import type { Plan, SceneCatalog } from '@short-cut/schema'
import { resolveRef } from '../../../shared/scene-ref.ts'
import { beatRanges, displayedNumbers, indexedScriptNumbers, overlaps, scriptBeats, scriptNumbers } from './beats.ts'
import { fillNumbers, shortlist } from './candidates.ts'
import type { Candidate } from './candidates.ts'
import type { ComposeInput, RuleFinding } from './rules.ts'

const record = (value: unknown): value is Record<string, unknown> =>
  Boolean(value && typeof value === 'object' && !Array.isArray(value))

export const candidateKey = ({ sceneId, presetId }: { sceneId: string; presetId?: string }) =>
  presetId ? `${sceneId}#${presetId}` : sceneId

export const requiredReelScene = (id: string) =>
  /^(?:caption|expr|cta)\./u.test(id) || id === 'title.hook' || id === 'full.title-card'

export function checkEvidenceNumbers(plan: Plan, catalog: SceneCatalog, input: ComposeInput) {
  const numbers = new Set(input.lines.flatMap(({ text }) => scriptNumbers(text).map(({ value }) => value)))
  const evidence = new Map((catalog.compose ?? []).flatMap((entry) => entry.tier === 'conditional' && entry.when?.numbers
    ? [[entry.ref, entry] as const] : []))
  const scenes = new Map(catalog.scenes.map((scene) => [scene.id, scene]))
  const excluded = new Set(plan.items.flatMap((item) => {
    const scene = scenes.get(item.sceneId)
    const preset = scene?.presets?.find(({ id }) => id === item.presetId)
    const draft = evidence.get(preset?.legacyId ?? scene?.legacyId ?? item.sceneId)
    if (!draft) return []
    const slots = new Set([...(draft.numberSlots ?? []), ...(scene?.textSlots ?? []), ...(Number(item.params.from) ? ['from'] : [])])
    return !numbers.size || [...slots].some((slot) =>
      displayedNumbers(String(item.params[slot] ?? '')).some(({ value }) => !numbers.has(value))) ? [item.id] : []
  }))
  if (!excluded.size) return []
  plan.items = plan.items.filter(({ id }) => !excluded.has(id) && !excluded.has(id.split('-companion-')[0]))
  return [{ code: 'invented_number', message: '대본에서 확인할 수 없는 숫자를 담은 장면을 건너뛰었어요.' }]
}

export function normalizeComposition(raw: unknown, catalog: SceneCatalog, input: ComposeInput, allowed?: ReadonlyMap<string, Candidate>) {
  const findings: RuleFinding[] = []
  const add = (code: string, message: string) => findings.push({ code, message })
  if (!record(raw) || !Array.isArray(raw.items)) return { value: raw, findings }
  const beats = scriptBeats(input.lines ?? [], input.duration)
  const selection = allowed ?? (catalog.compose && shortlist(catalog, beats, input).allowed)
  const numbers = beats.flatMap(({ text }) => scriptNumbers(text))
  const values = new Set(numbers.map(({ value }) => value))
  const items = raw.items.flatMap((original: unknown) => {
    if (!record(original) || typeof original.sceneId !== 'string') return [original]
    const item: Record<string, unknown> & { sceneId: string } = { ...original, sceneId: original.sceneId }
    const reference = resolveRef(catalog, item.sceneId)
    if (!reference) {
      add('off_list', '목록에서 찾을 수 없는 장면을 건너뛰었어요.')
      return []
    }
    item.sceneId = reference.sceneId
    if (reference.presetId) item.presetId = reference.presetId
    const scene = catalog.scenes.find(({ id }) => id === item.sceneId)!
    let preset = scene.presets?.find(({ id }) => id === item.presetId)
    if (typeof item.presetId === 'string' && !preset) {
      delete item.presetId
      add('unknown_preset', '목록에 없는 장면 모양을 기본 모양으로 바꿨어요.')
    }
    if (record(item.params)) {
      const params = { ...item.params }
      for (const key of ['position', 'x', 'y', 'sfx', 'images']) delete params[key]
      item.params = params
      if (!preset && item.presetId === undefined) {
        preset = scene.presets?.find(({ options }) => typeof options?.look === 'string' && options.look === params.look)
        if (preset) item.presetId = preset.id
      }
    }
    const fast = item.speed === 'fast' || scene.speed === 'fast' ||
      (record(item.params) && item.params.speed === 'fast') || (preset?.options ?? preset?.params)?.speed === 'fast'
    if (fast && (scene.kind !== 'camera' || !scene.uses.includes('hook') || typeof item.start !== 'number' ||
        typeof item.end !== 'number' || item.start > 0.5 || item.end > 2.5 || item.end - item.start > 2 + 1e-9)) {
      add('hook_fast', '빠른 화면 효과를 도입부 안에 2초 이하로 넣어 주세요.')
      return []
    }
    const key = candidateKey({ sceneId: item.sceneId, presetId: preset?.id })
    const candidate = selection?.get(key)
    if (candidate?.beats.includes('list') && Object.hasOwn((scene.options.properties ?? {}) as object, 'ticks') &&
        record(item.params) && typeof item.start === 'number' && typeof item.end === 'number') {
      const range = { start: item.start, end: item.end }
      const list = beatRanges(beats, 'list').find((group) => overlaps(range, group))
      if (list) item.params.ticks = list.lines.map(({ start }) => start).join('|')
    }
    const numberDraft = catalog.compose?.find((entry) => entry.tier !== 'excluded' && entry.ref ===
      (preset?.legacyId ?? scene.legacyId ?? scene.id))
    const protectedScene = numberDraft?.tier === 'conditional' && numberDraft.when?.numbers
    if (protectedScene && numberDraft.tier === 'conditional') {
      const params = record(item.params) ? item.params : {}
      const slots = new Set([...(numberDraft.numberSlots ?? []), ...scene.textSlots.filter((slot) => !slot.includes('.')),
        ...(Number(params.from) ? ['from'] : [])])
      const newNumber = [...slots].some((slot) =>
        displayedNumbers(String(params[slot] ?? '')).some(({ value }) => !values.has(value)))
      if (!values.size || newNumber) {
        add('invented_number', '대본에서 확인할 수 없는 숫자를 담은 장면을 건너뛰었어요.')
        return []
      }
      const at = typeof item.start === 'number' ? item.start : 0
      const known = numbers.filter((number) => beats.some((line) => line.start <= at + .3 &&
        scriptNumbers(line.text).some(({ value }) => value === number.value)))
      const available = known.length ? known : numbers
      const defaults = fillNumbers({ ...numberDraft, scene, preset }, available)
      const blank = '\u200b'
      if (numberDraft.ref === 'M29') {
        const percents = numbers.filter(({ token, value }) => token.endsWith('%') && value >= 0 && value <= 100)
        const [requested] = displayedNumbers(String(params.p ?? ''))
        const percent = requested ? percents.find(({ value }) => value === requested.value) :
          percents.find(({ value }) => available.some((number) => number.value === value))
        if (!percent) {
          add('invented_number', '대본에 있는 퍼센트만 고리 그래프에 쓸 수 있어요.')
          return []
        }
        params.p = percent.token
        const lines = [...beats].sort((a, b) => Math.abs(a.start - at) - Math.abs(b.start - at))
        let label = ''
        for (const line of lines) {
          const spoken = indexedScriptNumbers(line.text).find(({ token, value }) => token.endsWith('%') && value === percent.value)
          if (!spoken) continue
          const before = line.text.normalize('NFKC').slice(0, spoken.index).trimEnd()
          label = before.match(/(?:^|\s)([가-힣A-Za-z]+?)(?:은|는|이|가)$/u)?.[1] ?? ''
          if (!label && /[가-힣a-z]/iu.test(line.text.replace(/퍼센트/gu, '')) && line.text.length <= 250) label = line.text
          if (label) break
        }
        params.l1 = label || blank
        params.l2 = String(params.l2 ?? '').trim() || '나머지'
        params.l3 = String(params.l3 ?? '').trim() || blank
      } else if (numberDraft.ref === 'M31') {
        const points = displayedNumbers(String(params.vals ?? '')).map(({ value }) => value)
        const values = points.length ? points : available.map(({ value }) => value)
        const [goal] = displayedNumbers(String(params.goal ?? ''))
        if (values.some((value) => value < 0) || (goal && goal.value < 0)) {
          add('invented_number', '이 그래프는 음수 값을 그대로 보여 줄 수 없어 건너뛰었어요.')
          return []
        }
        params.vals = (values.length === 1 ? [values[0], values[0]] : values).join(' ')
        params.goal = String(goal?.value ?? values[0])
        for (const key of ['labs', 'unit', 'tag', 'k']) params[key] = String(params[key] ?? '').trim() || blank
      } else if (numberDraft.ref === 'M78') {
        for (const key of numberDraft.numberSlots ?? []) {
          const provided = String(params[key] ?? '')
          const valuesInSlot = displayedNumbers(provided)
          if (valuesInSlot.length < 2 || valuesInSlot.some(({ value }) => value < 0)) delete params[key]
        }
      }
      if ((preset?.needs ?? scene.needs).includes('stills')) {
        delete item.stills
        if (Object.hasOwn((scene.options.properties ?? {}) as object, 'images')) params.images = ''
      }
      item.params = { ...defaults, ...params }
    }
    if (selection && !selection.has(key) && !(requiredReelScene(item.sceneId) && !preset)) {
      add('off_list', '이번 대본의 후보 목록에 없는 장면을 건너뛰었어요.')
      return []
    }
    return [item]
  })
  const value = { ...raw, sfx: input.sfx ?? true, items, jumpcut: input.jumpcut }
  if (input.jumpcut === undefined) delete value.jumpcut
  return { value, findings }
}
