import { existsSync } from 'node:fs'
import { join } from 'node:path'
import { autoUpdater } from 'electron-updater'
import type { UpdateStatus } from '../../shared/workflow.ts'

export function connectUpdates(resources: string) {
  if (!existsSync(join(resources, 'app-update.yml'))) return undefined
  let state: UpdateStatus = { phase: 'idle' }
  let checking: Promise<unknown> | undefined
  autoUpdater.autoDownload = true
  autoUpdater.autoInstallOnAppQuit = false
  // 업데이트 구성에서 게시자 서명 검사를 유지하고 로그에 인증 헤더를 남기지 않는다.
  autoUpdater.logger = null
  autoUpdater.on('checking-for-update', () => { state = { phase: 'checking' } })
  autoUpdater.on('update-available', ({ version }) => { state = { phase: 'downloading', version } })
  autoUpdater.on('update-not-available', () => { state = { phase: 'current' } })
  autoUpdater.on('download-progress', ({ percent }) => { state = { ...state, percent } })
  autoUpdater.on('update-downloaded', ({ version }) => { state = { phase: 'ready', version } })
  const failed = (error: unknown) => {
    if (state.phase === 'failed') return
    const failure = error as { code?: string | number; domain?: string; message?: string } | undefined
    const code = failure?.code && /^[-a-z0-9_]+$/iu.test(String(failure.code))
      ? failure.code : /signature|code requirement|not signed|Squirrel/iu.test(failure?.message ?? '') ? 'signature' : 'update_failed'
    state = { ...state, phase: 'failed', code }
  }
  autoUpdater.on('error', failed)
  function check() {
    if (!checking && !['downloading', 'ready', 'installing'].includes(state.phase)) {
      checking = autoUpdater.checkForUpdates().then((result) => result?.downloadPromise).catch(failed).finally(() => { checking = undefined })
    }
    return state
  }
  const timer = setInterval(check, 6 * 60 * 60 * 1000)
  timer.unref()
  check()
  return {
    state: () => state, check,
    install() {
      if (state.phase !== 'ready') return state
      state = { ...state, phase: 'installing' }
      autoUpdater.quitAndInstall(false, true)
      return state
    },
  }
}
