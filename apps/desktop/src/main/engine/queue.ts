import type { ValidateFunction } from 'ajv'
import { guardOverseasJob, beginRightsCheck } from './overseas/guard.ts'
import { ApiError, invalidInput } from './errors.ts'
import type { JobHandler } from './handlers.ts'
import { engineLogger } from './logger.ts'
import { RunningJob, notWaiting } from './running-job.ts'
import type { Store } from './store.ts'
import type { Job, JobStart, JobType } from '@short-cut/schema'
import { ajv } from './validation.ts'

const minute = 60_000
export const workingLimits = {
  narrate: 10 * minute,
  'rights-check': minute,
  'overseas-script': 3 * minute,
  analyze: 30 * minute,
  compose: 3 * minute,
  'whatif-topics': 3 * minute,
  'whatif-story': 3 * minute,
  preview: 5 * minute,
  render: 60 * minute,
  cardnews: 10 * minute,
  selftest: minute,
}
export interface QueueOptions {
  handlers: readonly JobHandler[]
  timing?: { workingMs?: Partial<Record<JobType, number>>; inputMs?: number; cancelGraceMs?: number }
}

type LaneQueue = { pending: string[]; accepting: Promise<unknown>; busy: boolean }
type Registration = { handler: JobHandler; validate: ValidateFunction }
const newLane = (): LaneQueue => ({ pending: [], accepting: Promise.resolve(), busy: false })
const finished = (job: Job) => job.status !== 'working' && job.status !== 'input_required'

function alreadyFinished() {
  return new ApiError(409, 'job_already_finished', '이미 끝난 작업입니다.')
}

export class JobQueue {
  private readonly store: Store
  private readonly options: QueueOptions
  private readonly lanes = { analysis: newLane(), render: newLane(), ai: newLane(), gpu: newLane() }
  private readonly handlers = new Map<JobType, Registration>()
  private readonly active = new Map<string, { run: RunningJob; done: Promise<void> }>()
  private readonly cancellingQueued = new Map<string, Promise<Job>>()
  private closed = false

  constructor(store: Store, options: QueueOptions) {
    this.store = store
    this.options = options
    for (const handler of options.handlers) this.register(handler)
  }

  register<I extends Job['input']>(handler: JobHandler<I>) {
    if (this.handlers.has(handler.type)) throw new Error('이미 등록된 작업 처리기입니다.')
    this.handlers.set(handler.type, { handler: handler as JobHandler, validate: ajv.compile(handler.inputSchema) })
  }

  async start(input: JobStart) {
    await guardOverseasJob(this.store, input)
    const entry = this.handlers.get(input.type)
    if (!entry) throw new ApiError(400, 'job_type_unavailable', '이 종류의 작업 처리기를 사용할 수 없습니다.')
    if (!entry.validate(input.input)) throw invalidInput()
    const admission = this.lanes[entry.handler.lane]
    const insertion = admission.accepting.then(async () => {
      if (this.closed) throw new ApiError(503, 'internal', '엔진을 종료하는 중입니다.', true)
      const selected = await entry.handler.preflight?.(input.input, this.store.getProject(input.projectId))
      if (this.closed) throw new ApiError(503, 'internal', '엔진을 종료하는 중입니다.', true)
      const lane = this.lanes[selected ?? entry.handler.lane]
      const job = await this.store.createJob(input)
      if (input.type === 'rights-check') await beginRightsCheck(this.store, input.projectId, job.id)
      lane.pending.push(job.id)
      this.schedule(lane)
      return job
    })
    admission.accepting = insertion.catch(() => {})
    return insertion
  }

  private schedule(lane: LaneQueue) {
    if (lane.busy || this.closed) return
    lane.busy = true
    // 작업 제출의 202 응답을 전송한 뒤에 처리기를 시작한다.
    setImmediate(() => { void this.drain(lane) })
  }

  private async drain(lane: LaneQueue) {
    try {
      while (!this.closed && lane.pending.length) {
        const id = lane.pending[0]
        const cancellation = this.cancellingQueued.get(id)
        if (cancellation) await cancellation.catch(() => {})
        if (this.closed) break
        if (lane.pending[0] !== id) continue
        lane.pending.shift()
        const job = this.store.getJob(id)
        if (finished(job)) continue
        const entry = this.handlers.get(job.type)!
        const configured = this.options.timing
        const run = new RunningJob(this.store, id, {
          workingMs: configured?.workingMs?.[job.type] ?? workingLimits[job.type],
          inputMs: configured?.inputMs ?? 60 * minute,
          cancelGraceMs: configured?.cancelGraceMs ?? 5000,
        })
        const guarded = { ...entry.handler, run: async (ctx: Parameters<typeof entry.handler.run>[0]) => {
          await guardOverseasJob(this.store, job)
          return entry.handler.run(ctx)
        } }
        const done = run.execute(guarded).catch(async () => {
          const log = engineLogger(this.store.paths, id)
          log.error('job_execution_failed')
          try {
            await this.store.updateJob(id, (current) => finished(current) ? current : ({
              ...current, status: 'failed', question: undefined,
              error: { code: 'internal', message: '작업을 처리하지 못했습니다.', retryable: true },
            }))
          } catch {
            log.error('job_state_write_failed')
          }
        })
        this.active.set(id, { run, done })
        await done
        this.active.delete(id)
      }
    } finally {
      lane.busy = false
    }
  }

  async cancel(id: string) {
    const job = this.store.getJob(id)
    const active = this.active.get(id)
    if (finished(job) || active?.run.finishing) throw alreadyFinished()
    if (active) {
      active.run.stop('cancelled')
      return job
    }

    const existing = this.cancellingQueued.get(id)
    if (existing) return existing
    const lane = Object.values(this.lanes).find((lane) => lane.pending.includes(id))
    if (!lane) throw alreadyFinished()
    const cancelled = this.store.updateJob(id, (current) => ({
      ...current, status: 'cancelled',
      progress: { ...current.progress, stage: 'cancelled', message: '작업이 취소되었습니다.' },
    }))
    this.cancellingQueued.set(id, cancelled)
    try {
      const result = await cancelled
      const position = lane.pending.indexOf(id)
      if (position >= 0) lane.pending.splice(position, 1)
      return result
    } finally {
      this.cancellingQueued.delete(id)
    }
  }

  answer(id: string, value: unknown) {
    const job = this.store.getJob(id)
    const active = this.active.get(id)
    if (job.status !== 'input_required' || !active) throw notWaiting()
    return active.run.answer(value)
  }

  async stop() {
    this.closed = true
    await Promise.all(Object.values(this.lanes).map((lane) => lane.accepting))
    const active = [...this.active.values()]
    for (const { run } of active) run.stop('cancelled')
    await Promise.all([
      ...active.map(({ done }) => done),
      ...Object.values(this.lanes).flatMap((lane) => [...lane.pending].map((id) => this.cancel(id))),
    ])
  }
}
