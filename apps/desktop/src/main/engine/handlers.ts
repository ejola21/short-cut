import type { ChildProcess } from 'node:child_process'
import type { Artifact, Job, JobType, Project, WhatifTopic } from '@short-cut/schema'

export type Lane = 'analysis' | 'render' | 'ai' | 'gpu'
export type JSONSchema = Record<string, unknown>

export interface Logger {
  info(event: string): void
  error(event: string): void
}

export interface JobContext<I> {
  job: Readonly<Job>
  input: I
  jobDir: string
  signal: AbortSignal
  progress(stage: string, percent: number | null, message: string): void
  warn(warnings: string[]): Promise<void>
  ask(question: { prompt: string; schema: JSONSchema }): Promise<unknown>
  trackChild(child: ChildProcess): () => void
  log: Logger
}

export interface JobOutput {
  artifacts: Artifact[]
  exportPath?: string
  planId?: string
  overseasScript?: import('@short-cut/schema').OverseasScript
  rightsCheck?: import('@short-cut/schema').RightsCheckResult
  topics?: WhatifTopic[]
  captions?: string[]
  deckId?: string
  completionMessage?: string
  timings?: Record<string, number>
  whatifChecks?: import('../../shared/whatif-delivery.ts').WhatifChecks
  fontKey?: string
}


export interface JobHandler<I = Record<string, unknown>, O extends JobOutput = JobOutput> {
  type: JobType
  lane: Lane
  inputSchema: JSONSchema
  // A render preflight may select the GPU lane after resolving a saved plan.
  preflight?(input: I, project: Project): Promise<void | Lane>
  run(ctx: JobContext<I>): Promise<O>
}
