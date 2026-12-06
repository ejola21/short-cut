import type { Job } from '@short-cut/schema'

type Listener = (job: Job) => void
const intervalMs = 250

export class JobUpdates {
  private readonly listeners = new Set<Listener>()
  private readonly pending = new Map<string, Job>()
  private timer?: ReturnType<typeof setTimeout>
  private lastSent = -Infinity

  subscribe(listener: Listener) {
    this.listeners.add(listener)
    return () => { this.listeners.delete(listener) }
  }

  publish(job: Job) {
    if (this.listeners.size === 0) return
    this.pending.set(job.id, job)
    this.schedule()
  }

  private schedule() {
    if (this.timer !== undefined || this.pending.size === 0) return
    const remaining = intervalMs - (performance.now() - this.lastSent)
    if (remaining > 0) {
      this.timer = setTimeout(() => {
        this.timer = undefined
        this.schedule()
      }, Math.ceil(remaining))
      return
    }

    const next = this.pending.values().next()
    if (next.done) return
    this.pending.delete(next.value.id)
    this.lastSent = performance.now()
    for (const listener of this.listeners) {
      try {
        listener(next.value)
      } catch {
        console.error('작업 상태 알림을 전달하지 못했습니다.')
      }
    }
    this.schedule()
  }

  close() {
    clearTimeout(this.timer)
    this.timer = undefined
    this.pending.clear()
    this.listeners.clear()
  }
}
