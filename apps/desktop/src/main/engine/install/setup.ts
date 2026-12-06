import { mkdir, mkdtemp, rm } from 'node:fs/promises'
import { join, basename, dirname } from 'node:path'
import { setTimeout as delay } from 'node:timers/promises'
import { performance } from 'node:perf_hooks'
import type { Job, Project } from '@short-cut/schema'
import type { SetupStatus } from '../../../shared/workflow.ts'
import type { WhisperModel, nativePaths, enginePaths } from '../paths.ts'
import { startEngine } from '../service.ts'
import { createNativeTools } from '../native-tools.ts'
import type { Route } from '../transport.ts'
import { invokeEngineRoute } from '../transport.ts'
import { writeJson, readJson } from '../files.ts'
import { downloadModel, fileSize, SetupError } from './download.ts'
import downloads from '../../../../downloads.json' with { type: 'json' }

function modelItem(model: WhisperModel) {
  return downloads.items.find(({ id }) => id === `whisper-${model}`)!
}
export function emptySetup(model: WhisperModel, phase: SetupStatus['phase']): SetupStatus {
  return { model, phase, total: modelItem(model).bytes, bytes: 0 }
}
export function mirrorModel(url: string, mirror?: string) {
  if (!mirror) return url
  const base = new URL(mirror)
  if (base.protocol !== 'http:' || base.hostname !== '127.0.0.1' || base.username || base.password) throw new SetupError('network')
  return new URL(basename(new URL(url).pathname), base.href.endsWith('/') ? base.href : base.href + '/').href
}

async function checkRuntime(paths: ReturnType<typeof enginePaths>, native: ReturnType<typeof nativePaths>,
  resources: string, model: WhisperModel, signal: AbortSignal) {
  await mkdir(paths.setupWork, { recursive: true, mode: 0o700 })
  const scratch = await mkdtemp(join(paths.setupWork, 'check-'))
  let engine: Awaited<ReturnType<typeof startEngine>> | undefined
  try {
    engine = await startEngine({ dataDirectory: scratch, engineVersion: 'setup',
      resourcesDirectory: resources, nativeEnvironment: { ...process.env, SHORTCUT_MODELS_DIR: dirname(native.model(model)) } })
    const route: Route = engine.route
    const call = async <T>(method: string, path: string, body?: unknown) => {
      const reply = await invokeEngineRoute(route, method, path, body)
      if (reply.status >= 300) throw new SetupError('tools')
      return reply.body as T
    }
    const tools = createNativeTools(native)
    const sample = join(scratch, 'check.mp4')
    const nativeCtx = { cwd: scratch, signal, trackChild: () => () => {}, log: { info() {}, error() {} } }
    await tools.ffmpeg(['-y', '-v', 'error', '-f', 'lavfi', '-i', 'color=navy:s=180x320:r=15:d=1',
      '-f', 'lavfi', '-i', 'sine=f=900:r=16000:d=1', '-c:v', 'mpeg4', '-c:a', 'aac', '-shortest', sample], nativeCtx)
    const project = await call<Project>('POST', '/v1/projects', { kind: 'reel', title: '준비 점검', sourcePath: sample })
    async function run(type: 'selftest' | 'analyze', input: Record<string, unknown>) {
      const started = performance.now()
      const job = await call<Job>('POST', '/v1/jobs', { projectId: project.id, type, input })
      try {
        for (;;) {
          signal.throwIfAborted()
          const current = await call<Job>('GET', `/v1/jobs/${job.id}`)
          if (current.status === 'completed') return Math.round(performance.now() - started)
          if (current.status !== 'working') throw new SetupError('tools')
          await delay(150, undefined, { signal })
        }
      } finally {
        if (signal.aborted) await call('POST', `/v1/jobs/${job.id}/cancel`, {}).catch(() => undefined)
      }
    }
    const selftestMs = await run('selftest', {})
    const analyzeMs = await run('analyze', { model, steps: ['audio', 'silences', 'transcribe', 'plan_cuts', 'apply_cuts'] })
    return { selftestMs, analyzeMs }
  } finally {
    try { await engine?.stop() } finally { await rm(scratch, { recursive: true, force: true }) }
  }
}

export function createSetup(paths: ReturnType<typeof enginePaths>, native: ReturnType<typeof nativePaths>,
  resources: string, model: () => WhisperModel, mirror?: string, development = false) {
  let status = emptySetup(model(), 'missing')
  let active: { controller: AbortController; work: Promise<void> } | undefined
  async function state() {
    if (active) return status
    const selected = model(), item = modelItem(selected)
    if (status.model !== selected) status = emptySetup(selected, 'missing')
    if (status.phase === 'paused' || status.phase === 'failed') return status
    const destination = native.model(selected)
    const ready = await readJson<{ sha256: string; checks?: SetupStatus['checks'] }>(paths.readyModel(selected)).catch(() => undefined)
    const bytes = await fileSize(destination)
    if (active) return status
    if (ready?.sha256 === item.sha256 && bytes === item.bytes || development && bytes > 0) {
      status = { ...emptySetup(selected, 'ready'), bytes: item.bytes, checks: ready?.checks }
    } else {
      status = { ...emptySetup(selected, 'missing'), bytes: Math.min(item.bytes, Math.max(0, await fileSize(destination + '.part'))) }
    }
    return status
  }
  function start() {
    if (active) return status
    const selected = model()
    const item = modelItem(selected), controller = new AbortController(), signal = controller.signal
    status = emptySetup(selected, 'downloading')
    const started = performance.now()
    let initial: number | undefined
    const work = Promise.resolve().then(async () => {
      try {
        await downloadModel({ ...item, url: mirrorModel(item.url, mirror) }, native.model(selected), signal, (bytes) => {
          initial ??= bytes
          const elapsed = (performance.now() - started) / 1000
          const rate = (bytes - initial) / elapsed
          status = { ...status, bytes, remaining: rate > 0 && elapsed > 0.4 ? Math.ceil((item.bytes - bytes) / rate) : undefined }
        })
        status = { ...status, phase: 'checking', remaining: undefined }
        const checks = await checkRuntime(paths, native, resources, selected, signal).catch(() => { throw new SetupError('tools') })
        await writeJson(paths.readyModel(selected), { sha256: item.sha256, checks })
        status = { ...status, phase: 'ready', checks }
      } catch (error) {
        status = { ...status, phase: signal.aborted ? 'paused' : 'failed', remaining: undefined,
          error: signal.aborted ? undefined : error instanceof SetupError ? error.code : 'network' }
      } finally { active = undefined }
    })
    active = { controller, work }
    return status
  }
  return {
    state, start, pause: () => { if (status.phase === 'downloading') active?.controller.abort(); return status },
    installing: (name: WhisperModel) => Boolean(active && status.model === name),
    async stop() { active?.controller.abort(); await active?.work },
  }
}
