import Ajv from 'ajv'
import { expandOverseas } from '../overseas/expand.ts'
import type { OverseasPlan } from '@short-cut/schema'
import { expandWhatif, validateWhatif } from '../compose/whatif.ts'
import { unsupportedEmoji } from '../../../../../../packages/scenes/_kit/emoji/index.mjs'
import type { Plan, PlanItem, SceneCatalog, SceneCatalogEntry } from '@short-cut/schema'
import schema from '../../../../../../packages/schema/plan.schema.json' with { type: 'json' }
import { invalidInput } from '../errors.ts'
import { checkGraphicPlan } from './graphic-plan.ts'
import { layoutForItem } from './layout.ts'
import { panelScene } from './video-panels.ts'

const ajv = new Ajv({ strict: true, ownProperties: true, allErrors: true, useDefaults: true })
const checkPlan = ajv.compile<Plan>(schema)
const minDuration = 0.15
const tooShort = ({ start, end }: PlanItem) => end <= start || end - start + 1e-9 < minDuration
export function snapPlanEnd(end: number, duration: number, fps = 30) {
  return Math.abs(end - duration) <= 1 / fps + 1e-9 ? duration : end
}

function slotValues(value: unknown, slots: string[]): string[] {
  if (!slots.length) return typeof value === 'string' ? [value] : []
  if (!value || typeof value !== 'object') return []
  const [key, ...rest] = slots
  const fields = value as Record<string, unknown>
  if (!key.endsWith('[]')) return slotValues(fields[key], rest)
  const entries = fields[key.slice(0, -2)]
  return Array.isArray(entries) ? entries.flatMap((entry) => slotValues(entry, rest)) : []
}

export type PlanAnalysis = { durationSec: number; transcript: boolean; track: boolean; mask?: boolean; narrationDurations?: Record<string, number> }

export function parsePlan(raw: unknown): Plan {
  const plan = structuredClone(raw)
  if (!checkPlan(plan)) throw invalidInput('계획 형식을 확인해 주세요.')
  return plan
}

export function normalizeOptions(item: { params: Record<string, unknown> }, scene: SceneCatalogEntry, warn: (message: string) => void,
  soundIds: string[] = []) {
  const manifestProperties = scene.options.properties as Record<string, { default?: unknown }> | undefined
  const sfx = soundIds.length ? { anyOf: [{ type: 'boolean' }, { enum: soundIds }] } : { type: 'boolean' }
  const properties: Record<string, { type?: unknown; default?: unknown; enum?: string[]; anyOf?: unknown[] }> = { ...manifestProperties, ...(scene.kind !== 'card' && { sfx }),
    ...(scene.layout && { position: { enum: ['top', 'bottom'] } }) }
  const validator = new Ajv({ strict: true, ownProperties: true, allErrors: true, useDefaults: true })
    .compile({ ...scene.options, properties })
  const patterns = Object.keys((scene.options.patternProperties ?? {}) as object).map((pattern) => new RegExp(pattern, 'u'))
  const keys = new Set(Object.keys(item.params))
  for (const key of keys) {
    if (Object.hasOwn(properties ?? {}, key) || patterns.some((pattern) => pattern.test(key))) continue
    delete item.params[key]
    warn(`모르는 옵션 ${key}을(를) 지웠습니다.`)
  }

  const fixed = new Set<string>()
  const isValid: (params: unknown) => boolean = validator
  while (!isValid(item.params)) {
    const key = validator.errors?.find(({ instancePath }) => instancePath)?.instancePath.split('/')[1]
      ?.replaceAll('~1', '/').replaceAll('~0', '~')
    if (!key || fixed.has(key) || !Object.hasOwn(item.params, key)) return false
    fixed.add(key)
    const property = properties && Object.hasOwn(properties, key) ? properties[key] : undefined
    if (property && Object.hasOwn(property, 'default')) {
      item.params[key] = structuredClone(property.default)
      warn(`값이 잘못된 옵션 ${key}을(를) 기본값으로 바꿨습니다.`)
    } else {
      delete item.params[key]
      warn(`값이 잘못된 옵션 ${key}을(를) 지웠습니다.`)
    }
  }
  for (const key of Object.keys(item.params)) {
    if (!keys.has(key)) warn(`옵션 ${key}에 기본값을 채웠습니다.`)
  }
  return true
}

export function validatePlan(raw: unknown, catalog: SceneCatalog, analysis: PlanAnalysis) {
  const plan = parsePlan(raw)
  if (plan.source.kind === 'whatif') {
    const story = validateWhatif(plan.whatif, catalog, plan.source.durationSec)
    plan.items = expandWhatif(story, plan.source.durationSec).items
  }
  if (plan.source.kind === 'overseas' && plan.overseas?.template) {
    const expanded = expandOverseas(plan.overseas as OverseasPlan, plan.source.durationSec, analysis.narrationDurations)
    plan.items = expanded.items
    analysis = { ...analysis, durationSec: expanded.duration }
  }
  checkGraphicPlan(plan, catalog)
  const warnings: string[] = []
  const scenes = new Map(catalog.scenes.map((entry) => [entry.id, entry]))
  const soundIds = catalog.sounds?.map(({ id }) => id)
  if (!Number.isFinite(analysis.durationSec) || analysis.durationSec <= 0) {
    throw invalidInput('먼저 분석을 끝내 주세요')
  }

  const validateItem = (item: PlanItem) => {
    const warn = (message: string) => warnings.push(`장면 ${item.sceneId} (${item.id}) ${message}`)
    const scene = scenes.get(item.sceneId)
    if (!scene || scene.kind === 'card') {
      warn('목록에 없어 건너뛰었습니다.')
      return false
    }
    const preset = item.presetId ? scene.presets?.find(({ id }) => id === item.presetId) :
      scene.presets?.find(({ options }) => typeof options?.look === 'string' && options.look === item.params.look)
    if (item.presetId && !preset) throw invalidInput('장면의 모양을 확인해 주세요.')
    if (preset) {
      item.presetId = preset.id
      item.params = { ...(preset.options ?? preset.params), ...item.params }
    }
    if (!normalizeOptions(item, scene, warn, soundIds)) {
      warn('필요한 옵션을 채우지 못해 건너뛰었습니다.')
      return false
    }
    const start = Math.min(analysis.durationSec, item.start)
    const snappedEnd = snapPlanEnd(item.end, analysis.durationSec, plan.output.fps)
    const end = Math.min(analysis.durationSec, snappedEnd)
    if (start !== item.start || end !== snappedEnd) warn('시작 또는 끝을 영상 길이에 맞췄습니다.')
    item.start = start
    item.end = end
    if (tooShort(item)) {
      warn('시간이 뒤집혔거나 0.15초보다 짧아 건너뛰었습니다.')
      return false
    }
    for (const slot of scene.textSlots ?? []) {
      if (slotValues(item.params, slot.split('.')).some((value) => unsupportedEmoji(value).length)) {
        warn('지원하지 않는 이모지가 있어요.')
      }
    }
    const speed = scene.speed ?? (item.params.speed === 'fast' ? 'fast' : undefined)
    if (speed) item.speed ??= speed
    if (item.speed === 'fast' && (scene.kind !== 'camera' || !scene.uses.includes('hook') || end - start > 2 + 1e-9)) {
      throw invalidInput('빠른 확대는 2초 이하의 도입 장면에만 쓸 수 있어요.')
    }
    const needs = preset?.needs ?? scene.needs
    const defaultStills = preset?.stills ?? scene.stills
    if (defaultStills) item.stills ??= defaultStills
    const stills = item.stills
    if (stills && (!needs.includes('stills') || stills.some(({ at, count = 1, spread = 0 }) => {
      const offset = at === 'end' ? end - start : typeof at === 'number' ? at : 0
      return (at === undefined && (count < 2 || spread > 0)) || offset + spread > end - start + 1e-9
    }))) throw invalidInput('장면에서 쓸 정지 화면의 시각을 확인해 주세요.')
    const missing = needs.filter((need) => need !== 'stills' && !analysis[need] && !preset?.needs)
    if (missing.length) {
      warn(`${missing.map((need) => need === 'transcript' ? '대본' : '얼굴 추적').join('·')} 결과가 없어 건너뛰었습니다.`)
      return false
    }
    item.layer = (item.params.part === 'front' ? undefined : preset?.layer) ?? item.layer ?? scene.layerHint
    if (scene.id === panelScene) {
      item.layer = 'front'
      delete item.behindMask
    }
    if (layoutForItem(scene, item)?.behindPosition === 'top') {
      if (analysis.mask === false) {
        warn('머리 가림 자료가 없어 글자를 숨겼습니다.')
        return false
      }
      item.layer = 'behind'
      item.behindMask = 'head'
    }
    const behindMask = preset?.behindMask ?? scene.behindMask
    if (item.layer === 'behind' && behindMask) item.behindMask ??= behindMask
    if (item.layer === 'behind' && analysis.mask === false) {
      item.layer = 'front'
      delete item.behindMask
      warnings.push('사람 뒤 효과를 쓰려면 분석의 추적 단계가 필요해요')
    }
    return true
  }
  plan.items = plan.items.filter(validateItem)
  const occupied = new Set(plan.items.map(({ id }) => id))
  plan.items = plan.items.flatMap((item, itemIndex, items) => {
    const linked = (scenes.get(item.sceneId)?.companions ?? []).flatMap((link, index) => {
      if (Object.entries(link.when ?? {}).some(([key, value]) => item.params[key] !== value)) return []
      if (!link.when && link.sceneId === item.sceneId && item.params.part !== undefined) return []
      const scene = scenes.get(link.sceneId)
      if (!scene || scene.kind === 'card') return []
      const preset = scene.presets?.find(({ id }) => id === link.presetId)
      const start = item.start + (link.start ?? 0)
      const end = Math.min(item.end, item.start + (link.end ?? Infinity))
      const layer = link.layer ?? preset?.layer ?? scene.layerHint
      if (end - start < minDuration || items.some((other) => other !== item &&
        other.sceneId === scene.id && (!link.presetId || other.presetId === link.presetId) &&
        other.start === start && other.end === end && other.layer === layer &&
        Object.entries(link.params ?? {}).every(([key, value]) => other.params[key] === value))) return []
      const properties = scene.options.properties as Record<string, { default?: unknown }> | undefined
      const defaults = Object.fromEntries(Object.entries(properties ?? {})
        .filter(([, field]) => Object.hasOwn(field, 'default')).map(([key, field]) => [key, structuredClone(field.default)]))
      const inherited = Object.fromEntries((link.inherit ?? []).filter((key) => Object.hasOwn(item.params, key))
        .map((key) => [key, item.params[key]]))
      let id = `${item.id}-companion-${index + 1}`
      while (occupied.has(id)) id += `-${itemIndex + 1}`
      occupied.add(id)
      const companion: PlanItem = { id, sceneId: scene.id, start, end, layer,
        ...(link.presetId && { presetId: link.presetId }),
        ...(layer === 'behind' && link.behindMask && { behindMask: link.behindMask }),
        ...(link.sceneId === item.sceneId && item.stills && { stills: item.stills }),
        params: { ...defaults, ...(preset?.options ?? preset?.params), ...link.params, ...inherited, sfx: false } }
      return validateItem(companion) ? [companion] : []
    })
    return [item, ...linked]
  })

  const cameras = plan.items.filter((item) => scenes.get(item.sceneId)?.kind === 'camera').sort((a, b) => a.start - b.start)
  let previousEnd = 0
  const dropped = new Set<PlanItem>()
  for (const camera of cameras) {
    if (camera.start < previousEnd) {
      camera.start = previousEnd
      warnings.push(`카메라 장면 ${camera.id}의 시작을 앞 장면 끝으로 옮겼습니다.`)
    }
    if (tooShort(camera)) {
      dropped.add(camera)
      warnings.push(`카메라 장면 ${camera.id}의 남은 구간이 너무 짧아 건너뛰었습니다.`)
    } else {
      previousEnd = camera.end
    }
  }
  const pills = plan.items.filter(({ sceneId }) => sceneId === 'title.pill').sort((a, b) => a.start - b.start)
  for (let i = 1; i < pills.length; i++) {
    const previous = pills[i - 1]
    previous.end = Math.min(previous.end, pills[i].start)
    if (tooShort(previous)) dropped.add(previous)
  }
  const panels = plan.items.filter(({ sceneId }) => sceneId === panelScene).sort((a, b) => a.start - b.start)
  for (let i = 1; i < panels.length; i++) {
    const previous = panels[i - 1]
    if (previous.end <= panels[i].start) continue
    previous.end = panels[i].start
    if (tooShort(previous)) dropped.add(previous)
    warnings.push('세 칸 비교 장면이 겹쳐 앞 장면의 길이를 줄였어요.')
  }
  plan.items = plan.items.filter((item) => !dropped.has(item))
  return { plan, warnings }
}
