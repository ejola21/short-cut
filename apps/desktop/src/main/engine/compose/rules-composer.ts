import type { Deck, Plan, PlanItem, SceneCatalog } from '@short-cut/schema'
import { motionWindow } from '../../../shared/motion-window.ts'
import { beatRanges, overlaps, scriptBeats, scriptNumbers } from './beats.ts'
import { fitPhrase, polishEffectCopy, shortEffectCopy } from './effect-copy.ts'
import { fillNumbers, shortlist } from './candidates.ts'
import type { Candidate } from './candidates.ts'
import type { ComposeInput, ScriptLine } from './rules.ts'
import { emphasisWords, englishFocus, reelSceneBounds, themeForBrief } from './rules.ts'

const text = (value: string, max: number) => {
  const clean = value.replace(/[^\t\r\n\x20-\x7E\u3131-\u3163\uac00-\ud7a3‘’“”…「」·–—]/gu, ' ').replace(/[{}]/gu, '').trim()
  return fitPhrase(clean, max)
}
const mark = (value: string, max: number) => `{${text(value, max - 2)}}`

type Range = { start: number; end: number }

export function openRanges(body: Range, occupied: Range[]) {
  const gaps: Range[] = []
  let start = body.start
  for (const item of [...occupied].sort((a, b) => a.start - b.start)) {
    if (item.start >= body.end) break
    if (item.start > start) gaps.push({ start, end: item.start })
    start = Math.max(start, item.end)
  }
  if (start < body.end) gaps.push({ start, end: body.end })
  return gaps
}

export function composeReelByRules(input: ComposeInput, catalog: SceneCatalog): Plan {
  const { lines, brief, duration } = input
  const beats = scriptBeats(lines, duration)
  const selection = shortlist(catalog, beats, input)
  const items: PlanItem[] = []
  const texts: Range[] = []
  const { min, max } = reelSceneBounds(duration, brief.look)
  const hookEnd = Math.min(duration, 2.5)
  const body = { start: hookEnd, end: Math.max(hookEnd, duration - (selection.suggestedSets[0] && duration > 15 ? 4 : 3)) }
  const keyword = text(brief.keyword ?? '', 60)
  const topic = text(brief.topic || beats[0]?.text || '오늘의 이야기', 120) || '오늘의 이야기'
  const ctaWindow = { start: body.end, end: duration }
  const hookWindow = { start: 0, end: hookEnd }
  const quiet = brief.look === 'calm-open' ? 1 : .5
  const available = [...selection.allowed.values()]
  const byRef = (ref: string) => available.find((entry) => entry.ref === ref)
  const camera = (item: PlanItem) => item.sceneId.startsWith('camera.')
  const visible = (item: PlanItem) => !item.sceneId.startsWith('caption.') && !item.sceneId.startsWith('grade.')
  const used = (scene: string) => items.filter(({ sceneId }) => sceneId === scene).length
  function localLimit(start: number) {
    const times = [...items.filter(visible).map((item) => item.start), start, ...(items.some((item) => item.end === duration && visible(item)) ? [] : [ctaWindow.start])]
      .sort((a, b) => a - b)
    return times.some((time, i) => times[i + 3] !== undefined && times[i + 3] - time < 5 - 1e-6)
  }
  function add(sceneOrCandidate: string | Candidate, { start, end }: Range, params: PlanItem['params'] = {}) {
    const entry = typeof sceneOrCandidate === 'string' ? undefined : sceneOrCandidate
    const sceneId = typeof sceneOrCandidate === 'string' ? sceneOrCandidate : sceneOrCandidate.scene.id
    const preset = entry?.preset
    const layer = preset?.layer ?? entry?.scene.layerHint ?? 'front'
    if (end - start < .15 - 1e-6 || (layer === 'behind' && items.some(({ layer }) => layer === 'behind'))) return false
    items.push({ id: `item-${items.length + 1}`, sceneId, start, end, layer, params, ...(preset && { presetId: preset.id }) })
    if (!sceneId.startsWith('caption.') && (entry?.scene.textSlots.length || !entry && !sceneId.startsWith('camera.'))) {
      texts.push({ start, end })
    }
    return true
  }
  const putText = (entry: Candidate, line: string) =>
    entry.rulesFill && entry.scene.id !== 'prop.emoji-stickers' ? { [entry.rulesFill]: text(line, entry.maxLen[entry.rulesFill]) || topic } : {}
  add('caption.basic', { start: 0, end: duration }, { emphasis: emphasisWords(lines) })
  const hookOptions = (selection.groups.get('hook') ?? []).filter((entry) => entry.rulesFill && !entry.hookAssist &&
    entry.scene.kind === 'overlay' && /^(title\.|fx\.title)/u.test(entry.scene.id) && !entry.scene.layout?.behindPosition)
  const set = selection.suggestedSets[0]
  const setHook = set?.items.find(({ candidate: entry, start }) => start <= .5 && hookOptions.includes(entry))
  const hook = setHook?.candidate ?? hookOptions[(topic.length + (beats[0]?.text.length ?? 0)) % hookOptions.length]
  const hookText = shortEffectCopy(topic, hookWindow, input, true)
  if (hook) add(hook, hookWindow, putText(hook, hookText))
  else add('title.hook', hookWindow, { text: hookText })
  const setAssist = set?.items.find(({ candidate: entry, start }) => entry.hookAssist && !entry.scene.textSlots.length && start <= .5)
  if (setAssist && max > 4) add(setAssist.candidate, { start: setAssist.start, end: setAssist.end }, setAssist.params)
  const setCta = set?.items.at(-1)?.candidate
  const cta = setCta?.beats.includes('cta') && (!keyword || setCta.rulesFill) && !setCta.when?.numbers
    ? setCta : byRef(keyword ? 'R12' : 'R13')
  const ctaParams = keyword ? { keyword, text: keyword, ...(cta && putText(cta, keyword)) } : {}
  const ctaFields = cta?.scene.options.properties as Record<string, unknown> | undefined
  if (!cta || !add(cta, ctaWindow, Object.fromEntries(Object.entries(ctaParams).filter(([key]) => Object.hasOwn(ctaFields ?? {}, key))))) {
    add(keyword ? 'cta.comment' : 'cta.follow', ctaWindow, keyword ? { keyword } : {})
  }

  const [first, repeat] = englishFocus(lines)
  function expression(line: ScriptLine, repeatScene: boolean) {
    const next = lines[lines.indexOf(line) + 1]
    const meaning = next?.language === 'ko' ? text(next.text, 200) : ''
    const gap = openRanges(body, texts).find((range) => Math.min(range.end, line.end) - Math.max(range.start, line.start) >= .15)
    if (!gap) return
    const start = Math.max(gap.start, line.start)
    const end = Math.min(gap.end, Math.max(line.end, meaning ? next.end : line.end), start + 2.4)
    const phrase = text(line.text, 200) || topic
    add(repeatScene ? 'expr.quiz' : 'expr.card', { start, end }, repeatScene
      ? { question: meaning || '방금 표현을 떠올려 보세요.', answer: phrase, revealAt: Math.min(1, (end - start) / 2) }
      : { expression: phrase, meaning: meaning || '한 번 소리 내어 읽어 보세요.' })
  }
  if (repeat) expression(repeat, true)
  if (first) expression(first, false)

  const content = (['number', 'list', 'compare'] as const).flatMap((beat) =>
    beatRanges(beats, beat).map((range) => ({ ...range, beat })))
  let inserted = false
  for (const { beat, ...range } of content.filter(({ end, start }) => end - start >= 3)) {
    const numbers = range.lines.flatMap(({ text }) => scriptNumbers(text))
    const percent = numbers.find(({ token, value }) => token.endsWith('%') && value >= 0 && value <= 100)
    const motions = selection.motion.filter(({ beats }) => beats.includes(beat))
    if (percent) motions.sort((a, b) => Number(b.ref === 'M29') - Number(a.ref === 'M29'))
    for (const motion of motions) {
      const original = motion.scene.defaultDuration
      if (typeof original !== 'number') continue
      const length = Math.min(original * (brief.look === 'fast-open' ? .75 : 1), duration / 3, Math.max(original * .6, range.end - range.start))
      if (length + 1e-6 < original * .6) continue
      const fits = (gap: Range) => gap.end - gap.start >= length - 1e-6 && overlaps(gap, range)
      const fallback = openRanges(body, texts).find(fits)
      if (!fallback) continue
      const timing = motionWindow(body.end, length, input.lines as Parameters<typeof motionWindow>[2], range.start)
      const fallbackStart = Math.max(fallback.start, Math.min(range.start, fallback.end - length))
      const preferred = timing.start >= fallback.start && timing.end <= fallback.end && timing.end - timing.start >= length - 1e-6 &&
        overlaps(timing, range) ? timing.start : fallbackStart
      if (localLimit(preferred)) continue
      if (motion.when?.numbers && !numbers.length) continue
      if (motion.ref === 'M29' && !percent) continue
      if (motion.ref === 'M78' && numbers.length < 2) continue
      if ((motion.ref === 'M31' || motion.ref === 'M78') && numbers.some(({ value }) => value < 0)) continue
      const params = { ...putText(motion, topic), ...fillNumbers(motion, numbers) }
      if (motion.ref === 'M35' || motion.ref === 'M84') {
        for (let i = 0; i < (motion.ref === 'M35' ? 3 : 4); i++) {
          const line = range.lines[i]
          // Motion scenes fall back to sample copy if an option is blank.
          params[`s${i + 1}`] = line ? shortEffectCopy(line.text, line, input) : '\u200b'
        }
      } else if (motion.ref === 'M20') {
        params.bw = text(range.lines[0].text.split(/보다|대신|말고|vs\b/iu)[0], 12)
        params.aw = text(range.lines[0].text.split(/보다|대신|말고|vs\b/iu).at(-1) ?? '', 12)
        params.bd = ''
        params.ad = ''
      } else if (motion.ref === 'M29') {
        params.p = percent!.token
        params.cap = shortEffectCopy('비율 한눈에', { start: preferred, end: preferred + length }, input)
        params.l1 = params.l2 = params.l3 = ''
      } else if (motion.ref === 'M31') {
        const values = numbers.map(({ value }) => String(value))
        params.vals = (values.length === 1 ? [values[0], values[0]] : values).join(' ')
        params.goal = values[0]
        params.labs = ''
        params.tag = ''
        params.gl = '기록'
        params.unit = ''
        params.k = ''
      }
      inserted = add(motion, { start: preferred, end: preferred + length }, params)
      if (inserted) break
    }
    if (inserted) break
  }
  if (!inserted) {
    const gap = openRanges(body, texts).sort((a, b) => (b.end - b.start) - (a.end - a.start))[0]
    if (gap && gap.end - gap.start >= .15) {
      const length = Math.min(duration / 3, 2, (gap.end - gap.start) * .65)
      const start = gap.start + (gap.end - gap.start - length) / 2
      add('full.title-card', { start, end: start + length }, { title: shortEffectCopy(topic, { start, end: start + length }, input), subtitle: '한눈에 보기' })
    }
  }

  for (const range of content) {
    if (items.length - 1 >= max || (range.beat === 'number' && brief.look === 'calm-open' && used('fx.counter'))) continue
    const slot = openRanges(body, texts).find((gap) => gap.start <= range.start + .3 && overlaps(gap, range) && gap.end - gap.start >= .5)
    if (!slot) continue
    const start = Math.max(slot.start, range.start)
    if (localLimit(start)) continue
    const end = Math.min(slot.end, range.end, start + 2.6)
    if (range.beat === 'number') {
      const counter = byRef('R66')
      const [number] = scriptNumbers(range.lines[0].text)
      if (!counter || !number || used(counter.scene.id) >= 2) continue
      const spoken = range.lines[0].text
      const numberIndex = spoken.indexOf(number.token)
      const label = (numberIndex > 0 ? spoken.slice(0, numberIndex).trim().split(/\s+/u).slice(-2).join(' ') : topic)
      add(counter, { start, end }, { ...fillNumbers(counter, [number]), label: text(label, 20) })
    } else if (range.beat === 'list') {
      const list = (brief.look === 'typewriter' && byRef('R93')) || byRef('R11') || byRef('R72')
      if (!list || used(list.scene.id) >= 2) continue
      const entries = range.lines.slice(0, 5).map((line) => shortEffectCopy(line.text, line, input))
      const keepUntil = Math.min(slot.end, range.end)
      const ticks = range.lines.map((line) => line.start).join('|')
      const params = list.ref === 'R72' ? { heading: '순서대로 해 봐요', items: entries } : { text: entries.join('|') }
      add(list, { start, end: keepUntil }, { ...params, ticks })
    } else if (used('expr.compare') < 2) {
      const [before, after] = range.lines[0].text.split(/보다|대신|말고|vs\b/iu)
      if (before && after) add('expr.compare', { start, end }, { correct: text(after.trim(), 40), incorrect: text(before.trim(), 40) })
    }
  }

  const accents = (selection.groups.get('emphasis') ?? []).filter((entry) => entry.rulesFill && entry.scene.kind === 'overlay')
  const remaining = () => items.filter(visible).length < min
  const cameraScene = byRef('camera.zoom-in') ?? 'camera.zoom-in'
  function addCameras(step: number, length: number, offset = 2) {
    const starts = Array.from({ length: Math.max(0, Math.floor((body.end - body.start) / step)) }, (_, i) => body.start + offset + i * step)
    for (const start of starts) {
      if (!remaining()) break
      const range = { start, end: start + length }
      if (range.end > body.end - quiet || (silence && overlaps(range, silence)) || localLimit(start) || items.some((item) =>
        (camera(item) && item.start < range.end + 2 - 1e-6 && range.start < item.end + 2 - 1e-6) ||
        (/^(?:full|motion)\./u.test(item.sceneId) && overlaps(item, range)))) continue
      add(cameraScene, range)
    }
  }
  const findQuiet = () => openRanges(body, items.filter(visible)).sort((a, b) => (b.end - b.start) - (a.end - a.start))[0]
  const reserved = findQuiet()
  const silence = reserved && reserved.end - reserved.start >= quiet ? { start: reserved.end - quiet, end: reserved.end } : undefined
  let nextAccent = 0
  const topicAccents = new Set<PlanItem>()
  while (remaining()) {
    const picks = accents.length ? [...accents.slice(nextAccent % accents.length), ...accents.slice(0, nextAccent % accents.length)] : []
    const entry = picks.find((item) => used(item.scene.id) < Math.min(2, item.limit) &&
      ((item.preset?.layer ?? item.scene.layerHint) !== 'behind' || !items.some(({ layer }) => layer === 'behind'))) ??
      ((!accents.length && used('fx.highlight') < 2) ? 'fx.highlight' : undefined)
    if (!entry) break
    const gaps = openRanges(body, silence ? [...texts, silence] : texts).sort((a, b) => (b.end - b.start) - (a.end - a.start))
    const windows = gaps.filter((gap) => gap.end - gap.start >= .8).flatMap((gap) => {
      const length = Math.min(1.6, (gap.end - gap.start) / 2)
      const center = (gap.start + gap.end - length) / 2
      return [center, gap.start, gap.end - length].map((start) => ({ start, end: start + length }))
    })
    const window = windows.find(({ start }) => !localLimit(start))
    if (!window) break
    const line = lines.find((line) => line.start <= window.start && window.start < line.end)
    const copy = brief.topic?.trim() ? topic : shortEffectCopy(line?.text ?? topic, window, input)
    const params = typeof entry === 'string' ? { text: copy } : putText(entry, copy)
    if (!add(entry, window, params)) break
    if (brief.topic?.trim()) topicAccents.add(items[items.length - 1])
    nextAccent++
  }
  if (remaining()) addCameras(brief.look === 'fast-open' ? 2.6 : 2.9, brief.look === 'fast-open' ? .55 : .8)
  if (remaining()) addCameras(.2, .25, .1)
  for (const item of items) {
    polishEffectCopy(item, catalog.scenes.find(({ id }) => id === item.sceneId), input,
      item.start <= .5 && /^(?:title\.|fx\.title)/u.test(item.sceneId), topicAccents.has(item))
  }
  return {
    schemaVersion: 1, kind: 'reel', seed: 0, output: { width: 1080, height: 1920, fps: 30 },
    source: { kind: 'analysis', path: '', durationSec: duration },
    theme: themeForBrief(brief), sfx: input.sfx ?? true,
    items: items.sort((a, b) => Number(!a.sceneId.startsWith('caption.')) - Number(!b.sceneId.startsWith('caption.')) ||
      a.start - b.start),
  }
}

export function composeDeckByRules({ lines, brief }: ComposeInput, template: Deck): Deck {
  const title = text(brief.topic || lines.find(({ text }) => text.trim())?.text || '오늘의 영어 표현', 120) || '오늘의 영어 표현'
  const keyword = text(brief.keyword ?? '', 60)
  const english = lines.filter(({ language, text }) => language === 'en' && text.trim()).slice(0, 3)
  const meaning = (line: typeof english[number]) => {
    const next = lines[lines.indexOf(line) + 1]
    return next?.language === 'ko' ? text(next.text, 160) : ''
  }
  const phrase = text(english[0]?.text ?? title, 160) || title
  const wrapUp = '대본의 문맥에서 표현을 확인해 보세요.'
  const pairs = english.length ? english.map((line) => ({ english: text(line.text, 160), meaning: meaning(line) || wrapUp })) :
    [{ english: text(phrase, 160), meaning: '어떤 상황에서 쓰는 표현인지 떠올려 보세요.' }]
  if (pairs.length === 1) pairs.push({ english: text(phrase, 160), meaning: '새 상황에서 이 표현을 한 번 써 보세요.' })
  const values: Record<string, Record<string, unknown>> = {
    'card.cover': { title, subtitle: `${mark(phrase, 100)} 한 문장으로 연습해요.`, tag: '오늘의 영어 표현' },
    'card.expression': { phrase: mark(phrase, 140), meaning: pairs[0].meaning,
      example: pairs.at(1)?.english ?? pairs[0].english, exampleMeaning: pairs.at(1)?.meaning ?? pairs[0].meaning },
    'card.examples': { heading: '문장으로 확인해요', sentences: pairs.map((pair, index) =>
      index ? pair : { ...pair, english: mark(pair.english, 140) }) },
    'card.chat': { messages: [
      { side: 'left', text: '어떤 표현을 연습하고 있어요?' }, { side: 'right', text: mark(phrase, 140) },
    ] },
    'card.compare': { good: mark(phrase, 140), bad: '문맥과 맞지 않는 표현', note: '말하는 상황과 어울리는 표현을 골라 보세요.' },
    'card.quiz': { question: `어떤 문장이 ${mark(title, 80)}의 예일까요?`, choices: [phrase, '다른 상황의 표현'] },
    'card.answer': { answer: mark(phrase, 140), explanation: pairs[0].meaning },
    'card.list': { heading: mark(title, 100), items: ['표현을 읽어요.', '소리 내어 따라 해요.', '쓸 만한 상황을 떠올려요.'] },
    'card.cta': { headline: '한 문장 더 연습해요', keyword: mark(keyword || title, 60), guide: '표현을 저장하고 소리 내어 읽어 보세요.' },
  }
  return {
    schemaVersion: 1, kind: 'cardnews', title, theme: themeForBrief(brief), ...(keyword && { keyword }),
    ...(template.gallery && { gallery: template.gallery, legacyId: template.legacyId, group: template.group }),
    slides: template.slides.map(({ id, cardId, params }, index) => {
      if (!template.gallery) return { id, cardId, params: values[cardId] ?? params }
      if (cardId === 'card.cover' || cardId === 'card.cta') {
        return { id, cardId, params: { ...params, ...values[cardId] } }
      }
      const pair = pairs[index % pairs.length]
      if (cardId === 'card.text') {
        return { id, cardId, params: { ...params, title: mark(pair.english, 140), body: [pair.meaning] } }
      }
      return { id, cardId, params: { ...params, ...values[cardId] } }
    }),
  }
}
