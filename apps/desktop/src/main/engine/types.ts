import type { JobStatus, JobType } from '@short-cut/schema'

export const jobTypes = ['narrate', 'rights-check', 'overseas-script', 'analyze', 'whatif-topics', 'whatif-story', 'compose', 'preview', 'render', 'cardnews', 'selftest'] as const satisfies readonly JobType[]
export const jobStatuses = ['working', 'input_required', 'completed', 'failed', 'cancelled'] as const satisfies readonly JobStatus[]

export const ulidPattern = '^[0-9A-HJKMNP-TV-Z]{26}$'
const ulidRegex = new RegExp(ulidPattern)
export const isId = (value: string) => ulidRegex.test(value)
