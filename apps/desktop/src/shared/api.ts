import type { Job } from '../main/engine/types.ts'

export const requestChannel = 'shortcut:api:request'
export const updateChannel = 'shortcut:api:job-update'

export interface ApiResponse<T = unknown> {
  status: number
  body: T
}

export interface ShortcutApi {
  request(method: string, path: string, body?: unknown): Promise<ApiResponse>
  onJobUpdate(callback: (job: Job) => void): () => void
}
