import type { Job } from '@short-cut/schema'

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

export const desktopChannel = 'shortcut:desktop'

export interface ShortcutBridge {
  api: ShortcutApi
  media: { url(path: string): string }
  desktop: {
    filePath(file: File): string
    choose(action: 'video' | 'directory'): Promise<string | null>
    act(action: 'logs' | 'result' | 'copy' | 'notices' | 'report', jobId?: string): Promise<string | boolean | null>
  }
}
