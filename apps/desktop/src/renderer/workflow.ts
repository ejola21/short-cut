import { isSceneNumber, matchesSceneNumber } from '../../../../packages/mcp-adapter/src/scene-lookup.mjs'
import type { Job, Plan, PlanItem, Project, SceneCatalog, SceneCatalogEntry, TranscriptSegment } from '@short-cut/schema'
import type { ShortcutBridge } from '../shared/api.ts'
import type { AnalysisSummary, GuideState, PlanSnapshot, Settings } from '../shared/workflow.ts'

export const newGuide = (kind: GuideState['kind']): GuideState => ({
  kind, step: 1, choices: { cut: true, auto: true, position: 'auto', full: true }, topic: '', keyword: '', template: '', jobs: {},
})
export class RequestError extends Error {
  code: string
  constructor(code: string) { super(code); this.code = code }
}
export function workflowApi(bridge: ShortcutBridge) {
  async function request<T>(method: string, url: string, body?: unknown): Promise<T> {
    const response = await bridge.api.request(method, url, body)
    if (response.status < 200 || response.status >= 300) {
      throw new RequestError((response.body as { error?: { code?: string } })?.error?.code ?? 'internal')
    }
    return response.body as T
  }
  const projectPath = (id: string) => `/v1/projects/${id}`
  const project = (kind: Project['kind'], title: string, sourcePath?: string) =>
    request<Project>('POST', '/v1/projects', { kind, title, sourcePath })
  const currentJob = (id: string) => request<Job>('GET', `/v1/jobs/${id}`)
  const start = (id: string, type: Job['type'], input: Record<string, unknown>) =>
    request<Job>('POST', '/v1/jobs', { projectId: id, type, input })
  const saveGuide = (id: string, value: GuideState) => request<GuideState>('PUT', projectPath(id) + '/ui-state', value)
  async function wait(id: string, update: (job: Job) => void, signal?: AbortSignal) {
    for (;;) {
      signal?.throwIfAborted()
      const job = await currentJob(id)
      update(job)
      if (job.status === 'completed') return job
      if (job.status !== 'working') throw new RequestError(job.error?.code ?? (job.status === 'cancelled' ? 'job_cancelled' : 'internal'))
      await new Promise((resolve) => setTimeout(resolve, 350))
    }
  }
  return { request, project, start, wait, currentJob, saveGuide, projectPath }
}
export type WorkflowApi = ReturnType<typeof workflowApi>

const settingsTheme = ({ look: preset, accent }: Settings): Plan['theme'] =>
  ({ preset, ...(accent && { overrides: { accent } }) })

export function manualPlan(analysis: AnalysisSummary, settings: Settings): Plan {
  const durationSec = analysis.cuts?.outputDurationSec ?? analysis.transcript?.durationSec
  if (durationSec === undefined) throw new RequestError('not_found')
  return { schemaVersion: 1, kind: 'reel', source: { kind: 'analysis', path: '', durationSec },
    output: { width: 1080, height: 1920, fps: settings.fps }, seed: 0, theme: settingsTheme(settings), sfx: settings.sfx,
    items: analysis.transcript?.segments.length ? [{ id: 'caption', sceneId: 'caption.basic', params: {}, start: 0, end: durationSec, layer: 'front' }] : [],
  }
}
export function applyChoices(plan: Plan, guide: GuideState, settings: Settings, catalog: SceneCatalog): Plan {
  const kinds = new Map(catalog.scenes.map((scene) => [scene.id, scene]))
  return { ...plan, output: { ...plan.output, fps: settings.fps }, theme: settingsTheme(settings), sfx: settings.sfx,
    items: plan.items.filter((item) => guide.choices.full || !item.sceneId.startsWith('full.')).map((item): PlanItem => {
      if (guide.choices.position === 'auto' || !kinds.get(item.sceneId)?.layout) return item
      return { ...item, params: { ...item.params, position: guide.choices.position } }
    }),
  }
}
export async function createReelPreview(api: WorkflowApi, id: string, initial: GuideState, settings: Settings, catalog: SceneCatalog,
  display: (job: Job) => void, persist: (next: GuideState) => Promise<void>, provider?: 'auto' | 'rules', signal?: AbortSignal) {
  let state = initial
  const update = async (next: Partial<GuideState>) => { state = { ...state, ...next }; await persist(state) }
  const run = async (slot: keyof GuideState['jobs'], kind: Job['type'], input: Record<string, unknown>) => {
    const previous = state.jobs[slot]
    const old = previous ? await api.currentJob(previous) : undefined
    if (old?.status === 'completed') return old
    if (old?.status === 'working') return api.wait(old.id, display, signal)
    const job = await api.start(id, kind, input)
    await update({ jobs: { ...state.jobs, [slot]: job.id } })
    return api.wait(job.id, display, signal)
  }
  await run('analysis', 'analyze', { model: settings.model })
  if (!state.choices.cut) await run('recut', 'analyze', { cut: { enabled: false }, steps: ['plan_cuts', 'apply_cuts', 'track', 'reframe'] })
  if (!state.planId) {
    const endpoint = api.projectPath(id)
    const analysis = await api.request<AnalysisSummary>('GET', endpoint + '/analysis')
    let plan: Plan
    if (state.choices.auto) {
      const composition = await run('compose', 'compose', { target: 'reel', provider: provider ?? 'auto',
        brief: { topic: state.topic || undefined, keyword: state.keyword || undefined, look: settings.look } })
      if (!composition.planId) throw new RequestError('not_found')
      plan = (await api.request<PlanSnapshot>('GET', endpoint + '/plans/latest')).plan
    } else {
      plan = manualPlan(analysis, settings)
    }
    const { id: planId } = await api.request<{ id: string }>('POST', endpoint + '/plans', applyChoices(plan, state, settings, catalog))
    await update({ planId })
  }
  const stills = await run('stills', 'preview', { mode: 'stills', planId: state.planId })
  await update({ step: 5 })
  return { state, stills }
}

export function withRestoredCuts(cutlist: import('@short-cut/schema').CutList, restored: ReadonlySet<number>) {
  const keeps = [...cutlist.keeps, ...cutlist.cuts.filter((_, index) => restored.has(index)).map(({ start, end }) => ({ start, end }))]
    .sort((a, b) => a.start - b.start)
    .reduce<typeof cutlist.keeps>((ranges, range) => {
      const last = ranges.at(-1)
      if (last && range.start <= last.end + 1e-6) last.end = Math.max(last.end, range.end)
      else ranges.push({ ...range })
      return ranges
    }, [])
  return { ...cutlist, keeps, cuts: cutlist.cuts.filter((_, index) => !restored.has(index)),
    outputDurationSec: keeps.reduce((duration, { start, end }) => duration + end - start, 0) }
}

export function planAfterRecut(plan: Plan, before: import('@short-cut/schema').CutList, after: import('@short-cut/schema').CutList): Plan {
  function shifted(time: number) {
    if (time <= 0) return 0
    if (time >= before.outputDurationSec - 1e-6) return after.outputDurationSec
    let position = time
    for (const keep of before.keeps) {
      const length = keep.end - keep.start
      if (position <= length) {
        const source = keep.start + position
        return after.keeps.reduce((out, range) => out + Math.max(0, Math.min(range.end, source) - range.start), 0)
      }
      position -= length
    }
    return after.outputDurationSec
  }
  return { ...plan, source: { ...plan.source, durationSec: after.outputDurationSec },
    items: plan.items.flatMap((item) => {
      const start = shifted(item.start), end = shifted(item.end)
      return end - start < 0.15 - 1e-6 ? [] : [{ ...item, start, end }]
    }),
  }
}

export function matchesMotion(entry: SceneCatalogEntry, query: string) {
  const text = query.trim().toLowerCase()
  if (!text) return true
  if (isSceneNumber(text)) return matchesSceneNumber(entry.legacyId, text)
  return [entry.name, entry.description, entry.group].some((value) => value?.toLowerCase().includes(text))
}

export function motionWindow(duration: number, length: number, segments: TranscriptSegment[], time?: number) {
  const ordered = [...segments].sort((a, b) => a.start - b.start)
  const gaps: { start: number; end: number }[] = []
  let previousEnd = 0
  for (const segment of ordered) {
    const end = Math.min(segment.start, duration)
    if (end - previousEnd >= 0.15) gaps.push({ start: previousEnd, end })
    previousEnd = Math.max(previousEnd, Math.min(segment.end, duration))
  }
  if (duration - previousEnd >= 0.15) gaps.push({ start: previousEnd, end: duration })
  const anchor = time ?? ordered[0]?.end ?? 0
  const distance = ({ start, end }: { start: number; end: number }) => Math.max(start - anchor, anchor - end, 0)
  const gap = gaps.sort((a, b) => distance(a) - distance(b) || b.end - b.start - (a.end - a.start))[0]
  const boundary = ordered.find(({ end }) => end >= anchor)?.end ?? anchor
  const start = gap?.start ?? Math.max(0, Math.min(boundary, duration - Math.min(length, duration)))
  return { start, end: Math.min(gap?.end ?? duration, start + length) }
}

export function replaceScene(plan: Plan, scene: SceneCatalogEntry, id?: string, preset?: Record<string, unknown>,
  placement?: { start: number; end: number }, presetId?: string): Plan {
  const original = plan.items.find((item) => item.id === id)
  const params = Object.fromEntries(Object.entries((scene.options.properties ?? {}) as Record<string, { default?: unknown }>)
    .filter(([, value]) => Object.hasOwn(value, 'default')).map(([key, value]) => [key, structuredClone(value.default)]))
  const start = original?.start ?? placement?.start ?? 0
  const fast = scene.speed ?? (preset?.speed === 'fast' ? 'fast' as const : undefined)
  const variant = scene.presets?.find(({ id }) => id === presetId)
  const length = variant?.defaultDuration ?? scene.defaultDuration
  const end = length === 'end' ? (plan.source.kind === 'graphic'
    ? Math.min(plan.source.durationSec, start + 3) : plan.source.durationSec)
    : original?.end ?? placement?.end ?? Math.min(plan.source.durationSec, start + (length ?? 2.5))
  const layer = variant?.layer ?? scene.layerHint
  const behindMask = variant?.behindMask ?? scene.behindMask
  const stills = variant?.stills ?? scene.stills
  const item = { id: original?.id ?? crypto.randomUUID(), sceneId: scene.id, start,
    end: fast ? Math.min(end, start + 1.5) : end, layer,
    ...(presetId && { presetId }), ...(fast && { speed: fast }),
    ...(layer === 'behind' && behindMask && { behindMask }), ...(stills && { stills }),
    params: { ...params, ...structuredClone(preset) } }
  return { ...plan, items: original ? plan.items.map((entry) => entry.id === id ? item : entry) : [...plan.items, item] }
}

export function textFields(params: Record<string, unknown>, path: string) {
  const slots: { keys: string[]; value: string }[] = []
  function walk(value: unknown, parts: string[], keys: string[]) {
    if (!parts.length) {
      if (typeof value === 'string' || value === undefined) slots.push({ keys, value: typeof value === 'string' ? value : '' })
      return
    }
    if (!value || typeof value !== 'object') return
    const [next, ...rest] = parts
    if (next.endsWith('[]')) {
      const key = next.slice(0, -2)
      const list = (value as Record<string, unknown>)[key]
      if (Array.isArray(list)) list.forEach((entry, index) => walk(entry, rest, [...keys, key, String(index)]))
    } else walk((value as Record<string, unknown>)[next], rest, [...keys, next])
  }
  walk(params, path.split('.'), [])
  return slots
}

export function editTextField(params: Record<string, unknown>, keys: string[], value: string): Record<string, unknown> {
  const changed = structuredClone(params)
  let object = changed
  for (const key of keys.slice(0, -1)) object = object[key] as Record<string, unknown>
  object[keys.at(-1)!] = value
  return changed
}
export const safeOutputName = (value: string, fallback: string) =>
  Array.from(value, (char) => char.charCodeAt(0) < 32 || '<>:"/\\|?*'.includes(char) ? ' ' : char)
    .join('').trim().replace(/[. ]+$/u, '') || fallback
