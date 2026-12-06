import type { ChildProcess } from 'node:child_process'
import type { Artifact, Job, JobType } from '@short-cut/schema'

export type Lane = 'analysis' | 'render' | 'ai'
export type JSONSchema = Record<string, unknown>

export interface Logger {
  info(event: string): void
  error(event: string): void
}

export interface PythonWorkerClient {
  request(method: string, params?: unknown, signal?: AbortSignal): Promise<unknown>
  forJob?(hooks: PythonJobHooks): PythonWorkerClient
}

export interface JobContext<I> {
  job: Readonly<Job>
  input: I
  jobDir: string
  signal: AbortSignal
  progress(stage: string, percent: number | null, message: string): void
  ask(question: { prompt: string; schema: JSONSchema }): Promise<unknown>
  trackChild(child: ChildProcess): () => void
  log: Logger
  python: PythonWorkerClient
}

export interface JobOutput {
  artifacts: Artifact[]
}

export type PythonJobHooks = Pick<JobContext<unknown>, 'trackChild' | 'progress' | 'signal'>

export interface JobHandler<I = Record<string, unknown>, O extends JobOutput = JobOutput> {
  type: JobType
  lane: Lane
  inputSchema: JSONSchema
  run(ctx: JobContext<I>): Promise<O>
}
