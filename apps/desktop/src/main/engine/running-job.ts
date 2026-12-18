import type { ChildProcess } from 'node:child_process'
import type { ValidateFunction } from 'ajv'
import { ApiError, invalidInput } from './errors.ts'
import type { JobContext, JobHandler, JobOutput } from './handlers.ts'
import { engineLogger } from './logger.ts'
import type { Store } from './store.ts'
import type { Job } from '@short-cut/schema'
import { ajv } from './validation.ts'

export type TaskTiming = { workingMs: number; inputMs: number; cancelGraceMs: number }
type Question = NonNullable<Job['question']>
type StopReason = 'cancelled' | 'job_timeout'
type Outcome = { output: JobOutput } | { failure: unknown } | { forced: true }

function deferred<T>() {
  let resolve!: (value: T) => void
  let reject!: (error: unknown) => void
  const promise = new Promise<T>((success, failure) => {
    resolve = success
    reject = failure
  })
  return { promise, resolve, reject }
}

const cancelled = { code: 'job_cancelled', message: '작업이 취소되었습니다.', retryable: false }
const timeout = { code: 'job_timeout', message: '작업의 제한 시간이 지났습니다.', retryable: true }
const internal = { code: 'internal', message: '작업을 처리하지 못했습니다.', retryable: false }

export function notWaiting() {
  return new ApiError(409, 'job_not_waiting', '이 작업은 입력을 기다리고 있지 않습니다.')
}

export class RunningJob {
  private readonly store: Store
  private readonly id: string
  private readonly timing: TaskTiming
  private readonly controller = new AbortController()
  private readonly forced = deferred<void>()
  private readonly quiet = deferred<void>()
  private readonly children = new Map<ChildProcess, { references: number; forget: () => void }>()
  private reason?: StopReason
  private workingTimer?: ReturnType<typeof setTimeout>
  private inputTimer?: ReturnType<typeof setTimeout>
  private forceTimer?: ReturnType<typeof setTimeout>
  private budget: number
  private workStarted?: number
  private pending?: ReturnType<typeof deferred<unknown>> & { validate: ValidateFunction; accepting: boolean }
  private handlerEnded = false
  finishing = false

  constructor(store: Store, id: string, timing: TaskTiming) {
    this.store = store
    this.id = id
    this.timing = timing
    this.budget = timing.workingMs
  }

  private startWorkClock() {
    if (this.reason) return
    this.workStarted = performance.now()
    this.workingTimer = setTimeout(() => this.stop('job_timeout'), this.budget)
  }

  private pauseWorkClock() {
    clearTimeout(this.workingTimer)
    if (this.workStarted !== undefined) {
      this.budget = Math.max(0, this.budget - (performance.now() - this.workStarted))
      this.workStarted = undefined
    }
  }

  private notifyQuiet() {
    if (this.handlerEnded && this.children.size === 0) this.quiet.resolve()
  }

  stop(reason: StopReason) {
    if (this.reason || this.finishing) return
    this.reason = reason
    this.pauseWorkClock()
    clearTimeout(this.inputTimer)
    const detail = reason === 'cancelled' ? cancelled : timeout
    const error = new ApiError(409, detail.code, detail.message, detail.retryable)
    this.forceTimer = setTimeout(() => {
      for (const child of this.children.keys()) child.kill('SIGKILL')
      this.forced.resolve()
    }, this.timing.cancelGraceMs)
    this.controller.abort(error)
    this.pending?.reject(error)
  }

  private trackChild(child: ChildProcess): () => void {
    if (this.finishing) {
      if (this.reason) child.kill('SIGKILL')
      return () => {}
    }
    if (child.exitCode !== null || child.signalCode !== null) return () => {}
    let tracked = this.children.get(child)
    if (!tracked) {
      const forget = () => {
        child.off('exit', forget)
        child.off('error', forget)
        this.children.delete(child)
        this.notifyQuiet()
      }
      tracked = { references: 0, forget }
      this.children.set(child, tracked)
      child.once('exit', forget)
      child.once('error', forget)
    }
    const registration = tracked
    registration.references++
    let released = false
    return () => {
      if (released) return
      released = true
      if (--registration.references === 0) registration.forget()
    }
  }

  private async ask(question: Question): Promise<unknown> {
    this.controller.signal.throwIfAborted()
    if (this.pending || this.finishing) throw notWaiting()
    const pending = { ...deferred<unknown>(), validate: ajv.compile(question.schema), accepting: false }
    // 취소가 상태 저장보다 먼저 끝나도 같은 약속에서 오류를 처리한다.
    void pending.promise.catch(() => {})
    this.pending = pending
    this.pauseWorkClock()
    await this.store.updateJob(this.id, (job) => this.reason ? job : { ...job, status: 'input_required', question })
    this.controller.signal.throwIfAborted()
    if (!pending.accepting) this.inputTimer = setTimeout(() => this.stop('job_timeout'), this.timing.inputMs)
    return pending.promise
  }

  async answer(value: unknown): Promise<Job> {
    const pending = this.pending
    if (!pending || pending.accepting || this.reason || this.finishing || this.store.getJob(this.id).status !== 'input_required') {
      throw notWaiting()
    }
    if (!pending.validate(value)) throw invalidInput('질문에 맞는 답을 보내 주세요.')
    pending.accepting = true
    clearTimeout(this.inputTimer)
    try {
      const updated = await this.store.updateJob(this.id, (job) => ({ ...job, status: 'working', question: undefined }))
      this.pending = undefined
      this.startWorkClock()
      pending.resolve(value)
      return updated
    } catch (error) {
      pending.reject(error)
      throw error
    }
  }

  async execute(handler: JobHandler) {
    try {
      const current = await this.store.updateJob(this.id, (job) => this.reason ? job : ({
        ...job, progress: { stage: 'starting', percent: null, message: '작업을 시작하는 중입니다.' },
      }))
      const { directory } = this.store.paths.job(current.projectId, current.id)
      const log = engineLogger(this.store.paths, current.id)
      const job = structuredClone(current)
      const context: JobContext<Job['input']> = {
        job,
        input: job.input,
        jobDir: directory,
        signal: this.controller.signal,
        progress: (stage, percent, message) => {
          if (!this.reason && !this.finishing) {
            void this.store.updateProgress(this.id, { stage, percent, message }).catch(() => log.error('progress_write_failed'))
          }
        },
        warn: async (warnings) => {
          if (!warnings.length || this.reason || this.finishing) return
          await this.store.updateJob(this.id, (state) => this.reason ? state : ({
            ...state, warnings: [...(state.warnings ?? []), ...warnings],
            progress: { ...state.progress, message: warnings.join(' ') },
          }))
        },
        ask: (question) => this.ask(question),
        trackChild: (child) => this.trackChild(child),
        log,
      }
      this.startWorkClock()
      const completion = Promise.resolve().then(() => {
        this.controller.signal.throwIfAborted()
        return handler.run(context)
      }).then<Outcome, Outcome>((output) => ({ output }), (failure: unknown) => ({ failure })).finally(() => {
        this.handlerEnded = true
        this.notifyQuiet()
      })
      const outcome = await Promise.race([completion, this.forced.promise.then<Outcome>(() => ({ forced: true }))])
      if (this.reason) await Promise.race([this.quiet.promise, this.forced.promise])
      this.finishing = true
      this.pauseWorkClock()
      const timings = { run: (this.timing.workingMs - this.budget) / 1000 }

      if (this.reason === 'cancelled') {
        await this.store.updateJob(this.id, (state) => ({
          ...state, status: 'cancelled', question: undefined, timings,
          progress: { ...state.progress, stage: 'cancelled', message: cancelled.message },
        }))
      } else if (this.reason === 'job_timeout') {
        await this.fail(timeout, timings)
      } else if ('output' in outcome && !this.pending) {
        await this.store.updateJob(this.id, (state) => ({
          ...state, status: 'completed', timings: { ...timings, ...outcome.output.timings }, artifacts: outcome.output.artifacts,
          ...(outcome.output.exportPath && { exportPath: outcome.output.exportPath }),
          ...(outcome.output.planId && { planId: outcome.output.planId }),
          ...(outcome.output.captions && { captions: outcome.output.captions }),
          ...(outcome.output.overseasScript && { overseasScript: outcome.output.overseasScript }),
          ...(outcome.output.rightsCheck && { rightsCheck: outcome.output.rightsCheck }),
          ...(outcome.output.topics && { topics: outcome.output.topics }),
          ...(outcome.output.deckId && { deckId: outcome.output.deckId }),
          ...(outcome.output.whatifChecks && { whatifChecks: outcome.output.whatifChecks }),
          ...(outcome.output.fontKey !== undefined && { fontKey: outcome.output.fontKey }),
          progress: { stage: 'completed', percent: 100, message: outcome.output.completionMessage ??
            (state.warnings?.length ? `작업을 완료했습니다. 경고 ${state.warnings.length}건을 확인해 주세요.` : '작업을 완료했습니다.') },
        }))
      } else {
        const error = 'failure' in outcome && outcome.failure instanceof ApiError
          ? outcome.failure.body.error : internal
        await this.fail(error, timings)
      }
    } finally {
      this.finishing = true
      this.pauseWorkClock()
      clearTimeout(this.inputTimer)
      clearTimeout(this.forceTimer)
      this.pending?.reject(new Error('작업이 종료되었습니다.'))
      for (const { forget } of this.children.values()) forget()
    }
  }

  private async fail(error: NonNullable<Job['error']>, timings: Job['timings']) {
    await this.store.updateJob(this.id, (state) => ({
      ...state, status: 'failed', question: undefined, error, timings,
      progress: { ...state.progress, stage: 'failed', message: error.message },
    }))
  }
}
