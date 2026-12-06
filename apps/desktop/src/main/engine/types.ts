export interface Project {
  id: string
  kind: 'reel' | 'cardnews'
  title: string
  sourcePath?: string
  createdAt: string
  updatedAt: string
}

export const jobTypes = ['analyze', 'compose', 'preview', 'render', 'cardnews', 'selftest'] as const
export const jobStatuses = ['working', 'input_required', 'completed', 'failed', 'cancelled'] as const
export type JobType = typeof jobTypes[number]
export type JobStatus = typeof jobStatuses[number]

export interface Artifact {
  kind: 'video' | 'image' | 'json' | 'text'
  path: string
  bytes: number
  label: string
}

export interface Job {
  id: string
  projectId: string
  type: JobType
  status: JobStatus
  input: Record<string, unknown>
  progress: { stage: string; percent: number | null; message: string }
  createdAt: string
  updatedAt: string
  error?: { code: string; message: string; retryable: boolean }
  question?: { prompt: string; schema: Record<string, unknown> }
  timings?: Record<string, number>
  artifacts?: Artifact[]
}

export const ulidPattern = '^[0-9A-HJKMNP-TV-Z]{26}$'
const ulidRegex = new RegExp(ulidPattern)
export const isId = (value: string) => ulidRegex.test(value)
