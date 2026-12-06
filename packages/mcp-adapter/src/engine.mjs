import { spawn } from 'node:child_process'
import { createHash } from 'node:crypto'
import { access, lstat, readFile } from 'node:fs/promises'
import { homedir } from 'node:os'
import { isAbsolute, join } from 'node:path'
import { setTimeout as delay } from 'node:timers/promises'
import { creatorCopy } from './creator-copy.mjs'

const apiVersion = 'v1'
const releases = 'https://github.com/ejola21/short-cut/releases'

export class EngineError extends Error {}

async function json(file) {
  try {
    const info = await lstat(file)
    if (!info.isFile() || info.size > 16_384 || (process.getuid && info.uid !== process.getuid())) return
    return JSON.parse(await readFile(file, 'utf8'))
  } catch { return undefined }
}

export function createEngine({ env = process.env, home = homedir(), platform = process.platform, launch = spawn,
  startupMs = 15_000 } = {}) {
  const appData = env.APPDATA ?? join(home, 'AppData', 'Roaming')
  const localData = env.LOCALAPPDATA ?? join(home, 'AppData', 'Local')
  const profile = join(platform === 'win32' ? appData : join(home, 'Library', 'Application Support'), 'short-cut')
  const systemRoot = platform === 'win32' ? env.ProgramData ?? 'C:\\ProgramData' : '/Users/Shared'
  const hash = createHash('sha256').update(home).update('\0').update(profile).digest('hex').slice(0, 24)
  const fallback = join(systemRoot, 'ShortCut', hash)
  const executable = (directory) => join(directory, 'short-cut.app', 'Contents', 'MacOS', 'short-cut')

  async function descriptor() {
    if (env.SHORTCUT_ENGINE_FILE) return json(env.SHORTCUT_ENGINE_FILE)
    const choice = await json(join(profile, 'storage-choice.json'))
    for (const directory of [choice?.directory, profile, fallback]) {
      if (typeof directory !== 'string' || !isAbsolute(directory)) continue
      const info = await json(join(directory, 'engine.json'))
      if (info) return info
    }
  }

  async function request(info, method, path, body, signal) {
    const init = { method, signal, redirect: 'error', headers: { authorization: `Bearer ${info.token}` } }
    if (body !== undefined) {
      init.headers['content-type'] = 'application/json'
      init.body = JSON.stringify(body)
    }
    const response = await fetch(`http://127.0.0.1:${info.port}${path}`, init)
    const value = await response.json()
    if (!response.ok) throw new EngineError(creatorCopy(value?.error?.message ?? '쇼트컷에서 진행하지 못했어요. 다시 시도해 주세요.'))
    return value
  }

  async function probe() {
    const info = await descriptor()
    if (info?.schemaVersion !== 1 || !Number.isInteger(info.port) || info.port < 1 || info.port > 65535 ||
      typeof info.token !== 'string' || !/^[A-Za-z0-9_-]{16,256}$/u.test(info.token)) return
    const health = await request(info, 'GET', '/v1/health', undefined, AbortSignal.timeout(500)).catch(() => undefined)
    if (!health) return
    if (health.apiVersion !== apiVersion) {
      const revision = /^v(\d+)$/u.exec(health.apiVersion)?.[1]
      throw new EngineError(Number(revision) < 1 && revision !== undefined
        ? 'short-cut 앱을 업데이트해 주세요.' : 'short-cut 확장을 업데이트해 주세요.')
    }
    return { info, health }
  }

  async function findApp() {
    const files = env.SHORTCUT_APP_EXECUTABLE ? [env.SHORTCUT_APP_EXECUTABLE]
      : platform === 'darwin' ? [executable('/Applications'), executable(join(home, 'Applications'))]
        : platform === 'win32' ? [join(localData, 'Programs', 'short-cut', 'short-cut.exe')] : []
    for (const file of files) if (isAbsolute(file) && await access(file).then(() => true, () => false)) return file
    throw new EngineError(`short-cut 앱을 먼저 설치해 주세요. 내려받기 ${releases}`)
  }

  async function connect() {
    const running = await probe()
    if (running) return running
    const file = await findApp()
    const child = launch(file, ['--background'], { env, detached: true, stdio: 'ignore', windowsHide: true })
    let failed = false
    child.once('error', () => { failed = true })
    child.unref()
    const deadline = performance.now() + startupMs
    while (performance.now() < deadline && !failed) {
      const ready = await probe()
      if (ready) return ready
      await delay(100)
    }
    throw new EngineError('앱과 연결하지 못했어요. short-cut을 열고 설치 준비를 마친 뒤 다시 시도해 주세요.')
  }

  let connection
  function start() {
    connection ??= connect()
    // 도구가 호출되기 전 연결 실패도 처리한다.
    connection.catch(() => undefined)
    return connection
  }

  async function ready(signal) {
    signal.throwIfAborted()
    const initializing = start()
    return new Promise((resolve, reject) => {
      const abort = () => reject(signal.reason)
      signal.addEventListener('abort', abort, { once: true })
      initializing.then(resolve, reject).finally(() => signal.removeEventListener('abort', abort))
    })
  }

  return {
    start,
    async call(method, path, body, signal) {
      try {
        const { info } = await ready(signal)
        return await request(info, method, path, body, signal)
      } catch (error) {
        // 다시 호출할 때 새 포트·토큰을 읽되, 실행 요청을 자동으로 반복하지 않는다.
        if (!signal.aborted) connection = undefined
        throw error
      }
    },
  }
}
