import type { Plan, PlanItem, SceneCatalog } from '@short-cut/schema'
import { beatRanges, overlaps, scriptBeats } from './beats.ts'
import { insertBeats, sceneKey, shortlist } from './candidates.ts'
import { polishEffectCopy, shortEffectCopy } from './effect-copy.ts'
import { composeReelByRules, openRanges } from './rules-composer.ts'
import type { ComposeInput } from './rules.ts'

const caption = (item: PlanItem) => item.sceneId.startsWith('caption.')
const full = (item: PlanItem) => /^(?:full|motion)\./u.test(item.sceneId)
const endpoint = (a: number, b: number) => Math.abs(a - b) <= 1e-6

export function repairReel(plan: Plan, catalog: SceneCatalog, input: ComposeInput) {
  const { duration } = input
  const beats = scriptBeats(input.lines, duration)
  const { allowed } = shortlist(catalog, beats, input)
  const scenes = new Map(catalog.scenes.map((scene) => [scene.id, scene]))
  const info = (item: PlanItem) => allowed.get(sceneKey(item.sceneId, item.presetId))
  const hasText = (item: PlanItem) => !caption(item) && Boolean(scenes.get(item.sceneId)?.textSlots.length)
  const isTitle = (item: PlanItem) => /^(?:title\.|fx\.title)/u.test(item.sceneId) &&
    (scenes.get(item.sceneId)?.uses.includes('hook') || Boolean(info(item)?.beats.includes('hook') && item.start <= .5))
  const isAssist = (item: PlanItem) => item.speed === 'fast' || item.params.speed === 'fast' ||
    (info(item)?.hookAssist && !(item.start > 2.5 && info(item)?.ref === 'R56' && input.brief.look === 'fast-open'))
  const isCta = (item: PlanItem) => scenes.get(item.sceneId)?.uses.includes('cta') ||
    (endpoint(item.end, duration) && info(item)?.beats.includes('cta'))
  const changes = new Map<string, string>()
  const add = (code: string, text: string) => changes.set(code, text)
  const hookEnd = Math.min(2.5, duration)
  const hooks = plan.items.filter(isTitle).sort((a, b) => a.start - b.start)
  let hook = hooks.find(({ start, end }) => start <= .5 && end >= Math.min(duration, 2) && end <= Math.min(duration, 3))
  let fallback: Plan | undefined
  const defaults = () => fallback ??= composeReelByRules(input, catalog)
  const id = (prefix: string) => {
    let index = 1
    while (plan.items.some((item) => item.id === `${prefix}-${index}`)) index++
    return `${prefix}-${index}`
  }
  if (!hook || !hasText(hook)) {
    const reusable = hooks.find(hasText)
    const next = reusable ?? defaults().items.find(isTitle)
    if (next) {
      hook = { ...next, id: reusable?.id ?? id('auto-hook'), start: 0, end: hookEnd }
      add('hook', '도입 제목을 영상 처음에 맞췄어요.')
    }
  }
  const keepAssist = plan.items.find((item) => isAssist(item) && item.start <= .5 && item.end <= 2.5 && !hasText(item))
  let items = plan.items.filter((item) => {
    if (isTitle(item)) {
      if (item.id !== hook?.id || !endpoint(item.start, hook.start) || !endpoint(item.end, hook.end)) add('hook', '도입 제목을 하나로 정리했어요.')
      return false
    }
    if (isAssist(item) && item !== keepAssist) {
      add('hook_fast', '도입부 밖이나 글자가 겹치는 보조 효과를 뺐어요.')
      return false
    }
    if (hook && hasText(item) && !full(item) && overlaps(item, hook)) {
      if (item.end - hook.end >= .15) { item.start = hook.end; add('hook_overlap', '도입 제목과 겹친 효과의 시작을 늦췄어요.'); return true }
      add('hook_overlap', '도입 제목과 겹친 효과를 뺐어요.')
      return false
    }
    return true
  })
  if (hook) items.push(hook)
  const inserts = items.filter(full).sort((a, b) => a.start - b.start)
  items = items.filter((item) => !full(item))
  const ctaWindow = items.filter((item) => isCta(item) && item.start >= duration - 5)
  const body = { start: hook?.end ?? hookEnd, end: Math.max(hookEnd, Math.min(duration - 3, ...ctaWindow.map(({ start }) => start))) }
  const kept: PlanItem[] = []
  const staticMin = Math.min(.8, duration / 3, body.end - body.start)
  let budget = duration / 3
  for (const item of inserts) {
    const original = scenes.get(item.sceneId)?.defaultDuration
    const isMotion = item.sceneId.startsWith('motion.')
    const min = isMotion && typeof original === 'number' ? original * .6 : Math.max(.15, staticMin)
    const limit = isMotion && typeof original === 'number' ? original * 1.2 : budget
    const matching = isMotion ? insertBeats.filter((beat) => info(item)?.beats.includes(beat))
      .flatMap((beat) => beatRanges(beats, beat).filter(({ start, end }) => end - start >= 3)) : [body]
    const gaps = openRanges(body, [...items.filter(hasText), ...kept.map(({ start, end }) => ({ start: start - 3, end: end + 3 }))])
    const options = gaps.flatMap((gap) => matching.flatMap((range) => {
      const amount = Math.min(budget, limit, gap.end - gap.start, Math.max(min, item.end - item.start))
      const from = Math.max(gap.start, range.start - amount + .01)
      const to = Math.min(gap.end - amount, range.end - .01)
      if (amount + 1e-6 < min || from > to + 1e-6) return []
      const start = Math.max(from, Math.min(to, item.start))
      return [{ start, end: start + amount }]
    })).sort((a, b) => Math.abs(a.start - item.start) - Math.abs(b.start - item.start))
    if (!options.length || kept.length === 2) { add('insert', '길이와 간격을 지킬 수 있는 전체 화면 효과만 남겼어요.'); continue }
    const [time] = options
    if (!endpoint(time.start, item.start) || !endpoint(time.end, item.end)) add('insert', '전체 화면 효과의 위치와 길이를 맞췄어요.')
    kept.push({ ...item, ...time })
    budget -= time.end - time.start
  }
  if (!kept.length && body.end - body.start >= .15) {
    let gaps = openRanges(body, items.filter(hasText)).sort((a, b) => (b.end - b.start) - (a.end - a.start))
    if (!gaps.some(({ start, end }) => end - start >= staticMin)) {
      const protectedItems = items.filter((item) => item.sceneId.startsWith('expr.'))
      const fallback = openRanges(body, protectedItems).sort((a, b) => (b.end - b.start) - (a.end - a.start))[0]
      if (fallback && fallback.end - fallback.start >= staticMin) {
        const length = Math.min(1.8, duration / 3, fallback.end - fallback.start)
        const start = (fallback.start + fallback.end - length) / 2
        const take = { start, end: start + length }
        const remaining = items.filter((item) => !hasText(item) || !overlaps(item, take) || isTitle(item) || isCta(item) || protectedItems.includes(item))
        if (remaining.length !== items.length) add('insert_overlap', '전체 화면 요약과 겹친 보조 효과를 뺐어요.')
        items = remaining
        gaps = openRanges(body, items.filter(hasText)).sort((a, b) => (b.end - b.start) - (a.end - a.start))
      }
    }
    const gap = gaps.find(({ start, end }) => end - start >= Math.max(.15, staticMin)) ??
      gaps.find(({ start, end }) => end - start >= .15)
    if (gap) {
      const length = Math.min(1.8, duration / 3, gap.end - gap.start)
      const start = (gap.start + gap.end - length) / 2
      const time = { start, end: start + length }
      kept.push({ id: id('auto-insert'), sceneId: 'full.title-card', ...time,
        params: { title: shortEffectCopy(input.brief.topic ?? '', time, input), subtitle: '한눈에 보기' } })
      add('insert', '전체 화면 효과를 넣을 자리에 요약 카드를 추가했어요.')
    }
  }
  plan.items = [...items, ...kept].sort((a, b) => Number(caption(b)) - Number(caption(a)) || a.start - b.start)
  return changes
}

export function repairCopy(plan: Plan, catalog: SceneCatalog, input: ComposeInput) {
  const scenes = new Map(catalog.scenes.map((scene) => [scene.id, scene]))
  const notes = new Map<string, string>()
  for (const item of plan.items) {
    const scene = scenes.get(item.sceneId)
    const hook = item.start <= .5 && /^(?:title\.|fx\.title)/u.test(item.sceneId)
    const change = polishEffectCopy(item, scene, input, hook)
    if (change.repeated) notes.set('caption_copy', '자막과 겹치는 효과 문구를 짧은 요약이나 핵심어로 바꿨어요.')
    if (change.lengthy) notes.set('long_effect_copy', '효과 문구를 짧고 구체적인 핵심어로 바꿨어요.')
    if (change.handwriting) notes.set('small_effect_text', '손글씨가 48픽셀 이상으로 보이도록 문구를 줄이거나 포스트잇을 키웠어요.')
  }
  return notes
}
