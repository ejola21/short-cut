import { spawn } from 'node:child_process'
import type { ChildProcessWithoutNullStreams } from 'node:child_process'
import { createInterface } from 'node:readline'
import { ApiError } from './errors.ts'
import type { Logger, PythonJobHooks, PythonWorkerClient } from './handlers.ts'
import type { PythonCommand } from './paths.ts'

interface Pending {
  resolve: (value: unknown) => void
  reject: (cause: unknown) => void
  untrack?: () => void
  hooks?: PythonJobHooks
  signal?: AbortSignal
}

interface Worker {
  child: ChildProcessWithoutNullStreams
  pending: Map<number, Pending>
  closed: Promise<void>
  close: () => void
  ending: boolean
  idleTimer?: ReturnType<typeof setTimeout>
  killTimer?: ReturnType<typeof setTimeout>
}

function workerCrashed() {
  return new ApiError(500, 'worker_crashed', '분석 워커가 종료되었습니다. 다시 시도해 주세요.', true)
}

export class PythonSupervisor implements PythonWorkerClient {
  private readonly command?: PythonCommand
  private readonly idleMs: number
  private readonly log?: Logger
  private worker?: Worker
  private nextId = 0
  private stopped = false

  constructor(command?: PythonCommand, { idleMs = 600_000, log }: { idleMs?: number; log?: Logger } = {}) {
    this.command = command
    this.idleMs = idleMs
    this.log = log
  }

  get ready() {
    return this.command !== undefined
  }

  request(method: string, params?: unknown, signal?: AbortSignal) {
    return this.send(method, params, signal)
  }

  forJob(hooks: PythonJobHooks): PythonWorkerClient {
    return {
      request: (method, params, signal) => this.send(
        method, params, signal ? AbortSignal.any([hooks.signal, signal]) : hooks.signal, hooks,
      ),
    }
  }

  private async send(method: string, params?: unknown, signal?: AbortSignal, hooks?: PythonJobHooks) {
    signal?.throwIfAborted()
    while (this.worker?.ending) await this.worker.closed
    signal?.throwIfAborted()
    if (this.stopped) throw workerCrashed()
    const id = ++this.nextId
    const line = JSON.stringify({ jsonrpc: '2.0', id, method, params }) + '\n'
    const worker = this.worker ?? this.launch()
    clearTimeout(worker.idleTimer)
    return new Promise<unknown>((resolve, reject) => {
      const untrack = hooks?.trackChild(worker.child)
      worker.pending.set(id, { resolve, reject, untrack, hooks, signal })
      worker.child.stdin.write(line, (error) => {
        if (error) this.fail(worker)
      })
    })
  }

  private launch(): Worker {
    if (!this.command) {
      throw new ApiError(503, 'runtime_missing', 'Python 실행 환경이 준비되지 않았습니다.', true)
    }
    const { executable, args, pythonPath } = this.command
    const child = spawn(executable, args, {
      env: { ...process.env, PYTHONUTF8: '1', ...(pythonPath ? { PYTHONPATH: pythonPath } : {}) },
      stdio: ['pipe', 'pipe', 'pipe'], windowsHide: true,
    })
    let close!: () => void
    const closed = new Promise<void>((resolve) => { close = resolve })
    const worker: Worker = { child, closed, close, pending: new Map(), ending: false }
    this.worker = worker
    const input = createInterface({ input: child.stdout, crlfDelay: Infinity })
    input.on('line', (line) => this.receive(worker, line))
    child.stderr.on('data', () => this.log?.info('python_worker_stderr'))
    child.stdin.on('error', () => this.fail(worker))
    child.on('error', () => this.fail(worker))
    child.once('exit', () => { worker.ending = true })
    child.once('close', () => {
      clearTimeout(worker.idleTimer)
      clearTimeout(worker.killTimer)
      this.rejectPending(worker)
      if (this.worker === worker) this.worker = undefined
      worker.close()
    })
    return worker
  }

  private receive(worker: Worker, line: string) {
    let message
    try {
      message = JSON.parse(line)
    } catch {
      this.fail(worker)
      return
    }
    if (message?.jsonrpc !== '2.0') {
      this.fail(worker)
      return
    }
    if (message.method === 'progress') {
      const { requestId, stage, percent, message: text } = message.params ?? {}
      const pending = worker.pending.get(requestId)
      if (pending?.hooks && !pending.signal?.aborted && typeof stage === 'string' &&
          (percent === null || (typeof percent === 'number' && percent >= 0 && percent <= 100))) {
        pending.hooks.progress(stage, percent, typeof text === 'string' ? text : '분석하는 중입니다.')
      }
      return
    }

    const pending = worker.pending.get(message.id)
    if (!pending) return
    worker.pending.delete(message.id)
    pending.untrack?.()
    if (pending.signal?.aborted) pending.reject(pending.signal.reason)
    else if (message.error) pending.reject(new ApiError(500, 'internal', '분석 요청을 처리하지 못했습니다.'))
    else if (Object.hasOwn(message, 'result')) pending.resolve(message.result)
    else pending.reject(workerCrashed())
    if (worker.pending.size === 0 && !worker.ending) {
      worker.idleTimer = setTimeout(() => this.shutdown(worker), this.idleMs)
    }
  }

  private rejectPending(worker: Worker) {
    for (const pending of worker.pending.values()) {
      pending.untrack?.()
      pending.reject(workerCrashed())
    }
    worker.pending.clear()
  }

  private fail(worker: Worker) {
    this.rejectPending(worker)
    worker.ending = true
    worker.child.kill('SIGKILL')
  }

  private shutdown(worker: Worker) {
    if (worker.ending) return
    worker.ending = true
    clearTimeout(worker.idleTimer)
    worker.killTimer = setTimeout(() => worker.child.kill('SIGKILL'), 1000)
    worker.child.stdin.end(JSON.stringify({ jsonrpc: '2.0', id: ++this.nextId, method: 'shutdown' }) + '\n')
  }

  async stop() {
    this.stopped = true
    const worker = this.worker
    if (!worker) return
    this.shutdown(worker)
    await worker.closed
  }
}
