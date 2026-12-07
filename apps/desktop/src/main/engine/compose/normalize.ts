import type { SceneCatalog } from '@short-cut/schema'
import { resolveRef } from '../../../shared/scene-ref.ts'
import { displayedNumbers, scriptBeats, scriptNumbers } from './beats.ts'
import { fillNumbers, shortlist } from './candidates.ts'
import type { Candidate } from './candidates.ts'
import type { ComposeInput, RuleFinding } from './rules.ts'

const record = (value: unknown): value is Record<string, unknown> =>
  Boolean(value && typeof value === 'object' && !Array.isArray(value))

export const candidateKey = ({ sceneId, presetId }: { sceneId: string; presetId?: string }) =>
  presetId ? `${sceneId}#${presetId}` : sceneId

export const requiredReelScene = (id: string) =>
  /^(?:caption|expr|cta)\./u.test(id) || id === 'title.hook' || id === 'full.title-card'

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
      for (const key of ['position', 'x', 'y', 'sfx']) delete params[key]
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
    const numberDraft = catalog.compose?.find((entry) => entry.tier !== 'excluded' && entry.ref ===
      (preset?.legacyId ?? scene.legacyId ?? scene.id))
    const protectedScene = numberDraft?.tier === 'conditional' && numberDraft.when?.numbers
    if (protectedScene && numberDraft.tier === 'conditional') {
      const params = record(item.params) ? item.params : {}
      const slots = new Set([...(numberDraft.numberSlots ?? []), ...scene.textSlots.filter((slot) => !slot.includes('.'))])
      const newNumber = [...slots].some((slot) =>
        displayedNumbers(String(params[slot] ?? '')).some(({ value }) => !values.has(value)))
      if (!values.size || newNumber) {
        add('invented_number', '대본에서 확인할 수 없는 숫자를 담은 장면을 건너뛰었어요.')
        return []
      }
      const at = typeof item.start === 'number' ? item.start : 0
      const known = numbers.filter((number) => beats.some((line) => line.start <= at + .3 &&
        scriptNumbers(line.text).some(({ value }) => value === number.value)))
      const defaults = fillNumbers({ ...numberDraft, scene, preset }, known.length ? known : numbers)
      item.params = { ...defaults, ...params }
    }
    if (selection && !selection.has(key) && !(requiredReelScene(item.sceneId) && !preset)) {
      add('off_list', '이번 대본의 후보 목록에 없는 장면을 건너뛰었어요.')
      return []
    }
    return [item]
  })
  return { value: { ...raw, sfx: input.sfx ?? true, items }, findings }
}
