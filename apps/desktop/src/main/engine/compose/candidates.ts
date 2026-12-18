import type { ComposeBeat, ComposeCandidate, PlanItem, SceneCatalog, SceneCatalogEntry, ScenePreset, SceneSet } from '@short-cut/schema'
import { fitPhrase } from './effect-copy.ts'
import { resolveRef } from '../../../shared/scene-ref.ts'
import { beatRanges, overlaps, scriptNumbers } from './beats.ts'
import type { BeatLine } from './beats.ts'
import type { ComposeInput } from './rules.ts'

type Active = Exclude<ComposeCandidate, { tier: 'excluded' }>
export type Candidate = Active & { scene: SceneCatalogEntry; preset?: ScenePreset }
type Suggestion = { id: string; name: string; items: (Omit<PlanItem, 'id'> & { ref: string; candidate: Candidate })[] }
export const insertBeats = ['number', 'list', 'compare', 'emphasis'] as const
export const sceneKey = (sceneId: string, presetId?: string) => presetId ? `${sceneId}#${presetId}` : sceneId
const numberSets = new Set(['S5', 'S9', 'S12', 'S24'])
const skipSets = new Set(['S6', 'S22', 'S23'])
const props = (scene: SceneCatalogEntry) =>
  (scene.options.properties ?? {}) as Record<string, { default?: unknown; type?: string; minItems?: number; minimum?: number; maximum?: number }>

export function sceneDefaults(candidate: Candidate) {
  const defaults = Object.fromEntries(Object.entries(props(candidate.scene)).flatMap(([key, { default: value }]) =>
    value === undefined ? [] : [[key, value]]))
  return { ...defaults, ...(candidate.preset?.options ?? candidate.preset?.params) }
}

function stableRotate<T>(values: T[], key: string) {
  let hash = 2166136261
  for (const value of key) hash = Math.imul(hash ^ value.codePointAt(0)!, 16777619)
  const offset = (hash >>> 0) % values.length
  return [...values.slice(offset), ...values.slice(0, offset)]
}

export function fillNumbers(candidate: Candidate, numbers: ReturnType<typeof scriptNumbers>) {
  const params: Record<string, unknown> = {}
  if (!numbers.length) return params
  const defaults = sceneDefaults(candidate)
  let index = 0
  const next = () => numbers[index++ % numbers.length]
  for (const slot of candidate.numberSlots ?? []) {
    const value = defaults[slot]
    const field = props(candidate.scene)[slot]
    if (field?.type === 'number' || field?.type === 'integer') {
      params[slot] = next().value
    } else if (typeof value === 'string' && /\d/u.test(value)) {
      // Keep the chart separators and numeric fields, never its sample labels or units.
      const pattern = value.replace(/(?<![a-z])[+-]?(?:\d{1,3}(?:,\d{3})+|\d+)(?:\.\d+)?[%kmb]?/giu, '#')
      params[slot] = pattern.replace(/[\p{L}]+/gu, '').replaceAll('#', () => next().token).trim()
    } else params[slot] = next().token
  }
  return params
}

export function setSkeleton(set: SceneSet, resolved: Candidate[], beats: BeatLine[], input: ComposeInput): Suggestion {
  const { duration, brief } = input
  const short = duration <= 15
  const numbers = beats.flatMap(({ text }) => scriptNumbers(text))
  const ctaStart = Math.max(2.5, duration - 4)
  const bodyEnd = Math.max(2.5, ctaStart)
  const scale = duration / set.baseDurationSec
  let previousBody = 2.5
  const items = set.items.flatMap((entry, index) => {
    const candidate = resolved[index]
    const { scene, preset } = candidate
    const isLast = index === set.items.length - 1
    const span = Math.max(.15, (bodyEnd - 2.5) / Math.max(1, set.items.length - 2))
    const match = beats.find((line) => line.beats.some((beat) => candidate.beats.includes(beat)) &&
      line.start + .3 >= previousBody && overlaps(line, { start: 2.5, end: ctaStart }))
    const start = short ? entry.start * scale : index === 0 ? 0 : isLast ? ctaStart :
      Math.max(previousBody, Math.min(match?.start ?? 2.5 + (index - 1) * span, ctaStart - .15))
    const end = short ? entry.end * scale : index === 0 ? Math.min(2.5, duration) : isLast ? duration :
      Math.min(ctaStart, start + span, match?.end ?? ctaStart)
    if (end - start < .15) return []
    if (!short && index > 0 && !isLast) previousBody = end
    const params = { ...entry.params }
    for (const slot of scene.textSlots) {
      const maximum = candidate.maxLen[slot] ?? 20
      const value = isLast && brief.keyword && ['text', 'keyword'].includes(slot)
        ? brief.keyword : fitPhrase(match?.text ?? brief.topic ?? beats[0]?.text ?? '함께 살펴봐요', maximum)
      if (!slot.includes('.')) params[slot.replace(/\[\]$/u, '')] = slot.endsWith('[]') ? [value] : value
    }
    Object.assign(params, fillNumbers(candidate, match ? scriptNumbers(match.text).concat(numbers) : numbers))
    const finish = candidate.hookAssist ? Math.min(end, 2.5, start + 2) : end
    if (finish - start < .15) return []
    return [{ sceneId: scene.id, ...(preset && { presetId: preset.id }), start, end: finish, params, ref: candidate.ref, candidate }]
  })
  return { id: set.id, name: set.name, items }
}

export function shortlist(catalog: SceneCatalog, beats: BeatLine[], input: ComposeInput) {
  const numbers = beats.flatMap(({ text }) => scriptNumbers(text))
  const wholeScript = [input.brief.topic, ...beats.map(({ text }) => text)].join(' ').toLowerCase()
  const scenes = new Map(catalog.scenes.map((scene) => [scene.id, scene]))
  const metadata = new Map((catalog.compose ?? []).map((candidate) => [candidate.ref, candidate]))
  function resolve(draft: Active): Candidate | undefined {
    const ref = resolveRef(catalog, draft.ref)
    const scene = ref && scenes.get(ref.sceneId)
    if (!scene) return
    const preset = scene.presets?.find(({ id }) => id === ref.presetId)
    const needs = preset?.needs ?? scene.needs
    const layer = preset?.layer ?? scene.layerHint
    if (((draft.when?.track || needs.includes('track') || layer === 'behind') && !input.hasTrack) ||
      ((layer === 'behind' || scene.layout?.behindPosition) && input.hasMask === false) ||
      (needs.includes('transcript') && !beats.length) ||
      ((draft.when?.stills || needs.includes('stills')) && input.hasStills === false) ||
      (draft.when?.numbers && !numbers.length) ||
      (draft.ref === 'M29' && !numbers.some(({ token, value }) => token.endsWith('%') && value >= 0 && value <= 100)) ||
      (draft.when?.keywords && !draft.when.keywords.some((word) => wholeScript.includes(word.toLowerCase())))) return
    if (input.brief.look === 'fast-open' && draft.hookAssist && scene.kind === 'camera') {
      return draft.ref === 'R56' && beats.some(({ beats }) => beats.includes('list'))
        ? { ...draft, beats: ['list'], hookAssist: false, scene, preset } : undefined
    }
    if (input.brief.look === 'calm-open' && ['R05', 'R55', 'R108'].includes(draft.ref)) return
    return { ...draft, scene, preset }
  }
  const available = (catalog.compose ?? []).flatMap((draft) => {
    const candidate = draft.tier === 'excluded' ? undefined : resolve(draft)
    return candidate ? [candidate] : []
  })
  const key = input.brief.topic ?? beats[0]?.text ?? ''
  const groups = new Map<ComposeBeat, Candidate[]>()
  const active = new Set<ComposeBeat>(['hook', ...beats.flatMap((line) => line.beats), 'emphasis', 'cta'])
  for (const beat of active) {
    const matches = available.filter(({ beats, scene }) => beats.includes(beat) && scene.category !== 'motion')
    const byRef = (ref: string) => matches.find((entry) => entry.ref === ref)
    const anchors = (beat === 'number' ? ['R66'] : beat === 'list' ? ['R11', 'R72', ...(input.brief.look === 'typewriter' ? ['R93'] : [])] :
      beat === 'hook' ? ['R109'] : beat === 'cta' ? ['R12', 'R13'] : beat === 'emphasis' ? ['camera.zoom-in', 'fx.highlight'] : [])
      .flatMap((ref) => byRef(ref) ?? [])
    const others = stableRotate(matches.filter((item) => !anchors.includes(item)), key + beat +
      (beats.find((line) => line.beats.includes(beat))?.text ?? ''))
    groups.set(beat, [...anchors, ...others].slice(0, 5))
  }
  const motionEligible = insertBeats.slice(0, 3).some((beat) =>
    beatRanges(beats, beat).some(({ start, end }) => end - start >= 3))
  const motionOptions = motionEligible ? stableRotate(available.filter(({ scene, beats: tags }) =>
    scene.category === 'motion' && tags.some((beat) =>
      beatRanges(beats, beat).some(({ start, end }) => end - start >= 3))), key) : []
  const primary = insertBeats.slice(0, 3).flatMap((beat) =>
    beatRanges(beats, beat).some(({ start, end }) => end - start >= 3)
      ? motionOptions.find((entry) => entry.beats.includes(beat)) ?? [] : [])
  const supporting = motionOptions.filter(({ beats }) => beats.some((beat) => beat !== 'emphasis'))
  const motion = [...new Set([...primary, ...supporting, ...motionOptions])].slice(0, 4)
  const ids = [
    ...(input.brief.keyword && active.has('list') ? ['S3', 'S7', 'S20'] : []),
    ...(active.has('number') ? ['S8', ...stableRotate([...numberSets], key), 'S2', 'S16'] : []),
    ...(active.has('compare') ? ['S4', 'S10', 'S18'] : []),
    ...(beatRanges(beats, 'list').some(({ lines }) => lines.length >= 3) ? ['S13'] : []),
    ...(input.brief.keyword ? ['S1'] : ['S11', 'S19', 'S21']),
  ]
  const sets = catalog.sets ?? []
  const suggestedSets: Suggestion[] = []
  for (const id of new Set(ids)) {
    const set = sets.find((entry) => entry.id === id)
    if (!set || skipSets.has(id) || (numberSets.has(id) && !numbers.length)) continue
    const adjusted = { ...set, items: set.items.filter(({ legacyId }) =>
      !(id === 'S11' && legacyId === 'R66' && !numbers.length)).map((entry) =>
      id === 'S21' && entry.legacyId === 'R95' ? { ...entry, legacyId: 'R13' } : entry) }
    const resolved = adjusted.items.map(({ legacyId: ref }) => {
      if (!ref) return
      const draft = metadata.get(ref)
      if (draft?.tier === 'excluded' && ['R95', 'R16', 'R42', 'R107'].includes(ref)) return
      return resolve(draft && draft.tier !== 'excluded' ? draft :
        { ref, tier: 'auto', beats: [], maxLen: {}, line: '', limit: 2 })
    })
    if (resolved.some((entry) => !entry)) continue
    suggestedSets.push(setSkeleton(adjusted, resolved as Candidate[], beats, input))
    if (suggestedSets.length === 2) break
  }
  const candidates = [...new Set([...groups.values()].flat().concat(motion))]
  const allowed = new Map(candidates.concat(suggestedSets.flatMap(({ items }) => items.map(({ candidate }) => candidate)))
    .map((candidate) => [sceneKey(candidate.scene.id, candidate.preset?.id), candidate]))
  return { groups, motion, candidates, allowed, suggestedSets, numbers }
}
