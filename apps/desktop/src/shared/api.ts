import type { Job } from '@short-cut/schema'
import type { UserFontChange, UserFontId, UserFontState } from './workflow.ts'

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
    userFonts(): Promise<UserFontState | null>
    changeFont(action: 'install' | 'remove', id: UserFontId): Promise<UserFontChange | null>
    act(action: 'logs' | 'result' | 'copy' | 'notices' | 'report', jobId?: string): Promise<string | boolean | null>
  }
}
