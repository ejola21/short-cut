import type { ComposeBeat, Plan, PlanItem, SceneCatalog, SceneCatalogEntry } from '@short-cut/schema'
import { overlaps, scriptBeats } from './beats.ts'
import { sceneDefaults, sceneKey, shortlist } from './candidates.ts'
import type { Candidate } from './candidates.ts'
import { shortEffectCopy } from './effect-copy.ts'
import { createLayoutAudit } from './layout-audit.ts'
import type { ComposeLayoutInput } from './layout-audit.ts'
import { checkReelRules } from './rules.ts'
import type { ComposeInput } from './rules.ts'

const parentId = (id: string) => id.split('-companion-')[0]
const caption = (item: PlanItem) => item.sceneId.startsWith('caption.')
const total = (result: { front: number; behind: number }) => result.front + result.behind

export function repairLayout(plan: Plan, catalog: SceneCatalog, input: ComposeInput, context: ComposeLayoutInput) {
  const estimate = createLayoutAudit(plan, catalog, context)
  const before = estimate(plan)
  let after = before
  const repairs: string[] = []
  const warnings: string[] = []
  if (!total(before)) return { before, after, repairs, warnings }

  const scenes = new Map(catalog.scenes.map((scene) => [scene.id, scene]))
  const selection = shortlist(catalog, scriptBeats(input.lines, input.duration), input)
  const allowed = [...selection.allowed.values()]
  const previousViolations = new Set(checkReelRules(plan, catalog, input, selection).map(({ code }) => code))
  const role = (item: PlanItem): ComposeBeat | undefined => {
    const scene = scenes.get(item.sceneId)
    const candidate = selection.allowed.get(sceneKey(item.sceneId, item.presetId))
    if (item.end >= input.duration - 1e-6 && (scene?.uses.includes('cta') || candidate?.beats.includes('cta'))) return 'cta'
    if (item.start <= .5 && /^(?:title\.|fx\.title)/u.test(item.sceneId) &&
      (scene?.uses.includes('hook') || candidate?.beats.includes('hook'))) return 'hook'
  }
  const pinned = (item: PlanItem) => caption(item) || item.sceneId.startsWith('expr.') || Boolean(role(item))

  function replacement(item: PlanItem, entry: Candidate | SceneCatalogEntry): PlanItem | undefined {
    const scene = 'scene' in entry ? entry.scene : entry
    const candidate = 'scene' in entry ? entry : undefined
    const preset = candidate?.preset
    if (scene.kind !== 'overlay' || (preset?.layer ?? scene.layerHint) !== 'front' || scene.layout?.behindPosition ||
      scene.companions?.length || (preset?.needs ?? scene.needs).includes('stills')) return
    const slot = candidate?.rulesFill ?? (scene.textSlots.includes('text') ? 'text' : undefined)
    if (!slot || slot.includes('[]')) return
    const roleValue = role(item)
    const { start, end, id } = item
    const old = typeof item.params.text === 'string' ? item.params.text : ''
    const copy = roleValue === 'cta' ? input.brief.keyword?.trim() || '다음에도 함께해요' :
      shortEffectCopy(old, item, input, roleValue === 'hook')
    const fields = (scene.options.properties ?? {}) as Record<string, { maxLength?: number; default?: unknown }>
    const params = candidate ? sceneDefaults(candidate) : Object.fromEntries(Object.entries(fields)
      .flatMap(([key, field]) => field.default === undefined ? [] : [[key, field.default]]))
    params[slot] = [...copy].slice(0, fields[slot]?.maxLength ?? 60).join('')
    if (roleValue === 'cta' && Object.hasOwn(fields, 'keyword')) params.keyword = input.brief.keyword?.trim() || '다음 편'
    if (caption(item) && Object.hasOwn(item.params, 'emphasis') && Object.hasOwn(fields, 'emphasis')) params.emphasis = item.params.emphasis
    return { id, start, end, sceneId: scene.id, params, layer: 'front', ...(preset && { presetId: preset.id }) }
  }

  for (let round = 0; round < 12 && total(after); round++) {
    const behind = new Set(after.behindIssues.map(parentId))
    const issueIds = [...new Set([...after.behindIssues, ...after.frontIssues].map(parentId))]
    // 고정된 제목 띠가 자막을 가릴 때는 겹치는 제목도 보정 후보에 넣는다.
    const blocked = plan.items.filter((item) => issueIds.includes(parentId(item.id)))
    for (const item of plan.items) {
      if (pinned(item) || issueIds.includes(parentId(item.id)) || !blocked.some((other) => overlaps(item, other))) continue
      const scene = scenes.get(item.sceneId)
      if (scene?.fixedTextBand || scene?.layout) issueIds.push(parentId(item.id))
    }
    let accepted = false
    for (const id of issueIds) {
      const item = plan.items.find((entry) => entry.id === id)
      if (!item) continue
      // 보정 시 본 항목과 동반 장면이 함께 움직인다. 이미 계산한 카메라 경로는 유지한다.
      if (context.crops?.length && plan.items.some((entry) => parentId(entry.id) === id && scenes.get(entry.sceneId)?.kind === 'camera')) continue
      const code = behind.has(id) ? 'behind_visibility' : 'front_layout'
      function attempt(items: PlanItem[], action: string) {
        const next = { ...plan, items }
        const measured = estimate(next)
        const issueCount = (result: typeof before) => result.frontIssues.length + result.behindIssues.length
        if (total(measured) > total(after) ||
          (total(measured) === total(after) && issueCount(measured) >= issueCount(after)) ||
          (code === 'behind_visibility' && measured.behind >= after.behind)) return false
        if (checkReelRules(next, catalog, input, selection).some(({ code: rule }) =>
          !previousViolations.has(rule))) return false
        const repairCode = measured.behind < after.behind ? 'behind_visibility' : code
        const subject = repairCode === 'behind_visibility' ?
          '사람 뒤에서 글자를 70% 이상 보여 주기 어려워' : '얼굴을 피할 글자 자리가 부족해'
        plan.items = items
        after = measured
        repairs.push(repairCode)
        warnings.push(`${subject} ‘${scenes.get(item!.sceneId)?.name ?? '글자 효과'}’ 장면${action}`)
        return true
      }
      if (!caption(item) && !role(item)) {
        const spokenHere = input.lines.filter((line) => overlaps(item, line))
        for (const offset of [-.5, .5, -1, 1, -1.5, 1.5, -2, 2]) {
          const start = item.start + offset, end = item.end + offset
          if (start < 2.5 || end > input.duration - 3 || (spokenHere.length && !spokenHere.some((line) => overlaps({ start, end }, line)))) continue
          const moved = plan.items.map((entry) => parentId(entry.id) === id ? { ...entry, start: entry.start + offset, end: entry.end + offset } : entry)
          if (moved.some((entry) => entry.start < 0 || entry.end > input.duration + 1e-6)) continue
          if (attempt(moved, '의 시간을 옮겼어요.')) { accepted = true; break }
        }
        if (accepted) break
        // Keep the effect on the same beat and shorten the overlap before changing its content.
        for (const [start, end] of [[item.start + .5, item.end], [item.start, item.end - .5]]) {
          if (end - start < 1.5 || (spokenHere.length && !spokenHere.some((line) => overlaps({ start, end }, line)))) continue
          const trimmed = plan.items.map((entry) => parentId(entry.id) === id ?
            { ...entry, start: Math.max(start, entry.start), end: Math.min(end, entry.end) } : entry)
          if (trimmed.some((entry) => entry.start >= entry.end)) continue
          if (attempt(trimmed, '이 다른 글자와 겹치는 시간을 줄였어요.')) { accepted = true; break }
        }
        if (accepted) break
      }

      const purpose = role(item)
      const fallbackId = purpose === 'hook' ? 'title.hook' : purpose === 'cta' ?
        (input.brief.keyword ? 'cta.comment' : 'cta.follow') : undefined
      const fallback = fallbackId ? scenes.get(fallbackId) : undefined
      const original = selection.allowed.get(sceneKey(item.sceneId, item.presetId))
      const specific = original?.beats.some((beat) => beat === 'number' || beat === 'compare' || beat === 'list')
      const variants = caption(item) || item.sceneId.startsWith('expr.') || (!purpose && specific) ? [] :
        allowed.filter((candidate) => candidate.scene.id !== item.sceneId &&
          candidate.beats.includes(purpose ?? 'emphasis') && !candidate.when?.numbers)
      const alternatives = [...variants, ...(fallback ? [fallback] : [])]
      for (const entry of alternatives) {
        const front = replacement(item, entry)
        if (!front) continue
        const changed = plan.items.flatMap((chunk) => parentId(chunk.id) !== id ? [chunk] : chunk.id === id ? [front] : [])
        if (attempt(changed, '을 자리가 있는 앞쪽 효과로 바꿨어요.')) { accepted = true; break }
      }
      if (accepted) break
      if (!pinned(item) && attempt(plan.items.filter((entry) => parentId(entry.id) !== id), '을 뺐어요.')) { accepted = true; break }
    }
    if (!accepted) break
  }
  return { before, after, repairs: [...new Set(repairs)], warnings }
}
