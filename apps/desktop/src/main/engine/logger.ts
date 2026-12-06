import { appendFile } from 'node:fs/promises'
import type { Logger } from './handlers.ts'
import type { enginePaths } from './paths.ts'

export function engineLogger(paths: ReturnType<typeof enginePaths>, jobId?: string): Logger {
  function log(level: 'info' | 'error', event: string) {
    const at = new Date().toISOString()
    const file = paths.engineLog(at.slice(0, 10).replaceAll('-', ''))
    const line = JSON.stringify({ at, level, event, ...(jobId ? { jobId } : {}) }) + '\n'
    void appendFile(file, line).catch(() => {
      console.error('엔진 로그를 저장하지 못했습니다.')
    })
  }

  return { info: (event) => log('info', event), error: (event) => log('error', event) }
}
