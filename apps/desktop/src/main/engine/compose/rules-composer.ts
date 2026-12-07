import type { Deck, Plan, PlanItem } from '@short-cut/schema'
import type { ComposeInput, ScriptLine } from './rules.ts'
import { emphasisWords, englishFocus, reelSceneBounds } from './rules.ts'

const text = (value: string, max: number) => Array.from(value.replace(/[^\t\r\n\x20-\x7E\u3131-\u3163\uac00-\ud7a3‘’“”…「」·–—]/gu, ' ').replace(/[{}]/gu, '').trim()).slice(0, max).join('')
const mark = (value: string, max: number) => `{${text(value, max - 2)}}`

type Range = { start: number; end: number }

function openRanges(body: Range, occupied: Range[]) {
  const gaps: Range[] = []
  let start = body.start
  for (const item of [...occupied].sort((a, b) => a.start - b.start)) {
    if (item.start > start) gaps.push({ start, end: item.start })
    start = Math.max(start, item.end)
  }
  if (start < body.end) gaps.push({ start, end: body.end })
  return gaps
}

export function composeReelByRules({ lines, brief, duration }: ComposeInput): Plan {
  const items: PlanItem[] = []
  const texts: Range[] = []
  function add(sceneId: string, start: number, end: number, params: PlanItem['params'] = {}) {
    if (end - start + 1e-9 < 0.15) return false
    items.push({ id: `item-${items.length + 1}`, sceneId, start, end, layer: 'front', params })
    return true
  }
  const hookEnd = Math.min(duration, 2.5)
  const body = { start: hookEnd, end: Math.max(hookEnd, duration - 3) }
  const keyword = text(brief.keyword ?? '', 60)
  const topic = text(brief.topic || lines.find(({ text }) => text.trim())?.text || '오늘의 영어 표현', 120) || '오늘의 영어 표현'
  add('caption.basic', 0, duration, { emphasis: emphasisWords(lines) })
  add('title.hook', 0, hookEnd, { text: text(lines.find(({ text }) => text.trim())?.text || topic, 20) || topic })
  const english = lines.filter(({ language, text }) => language === 'en' && text.trim())
  const [first, repeat] = englishFocus(lines)
  function expression(line: ScriptLine, repeatScene: boolean) {
    const next = lines[lines.indexOf(line) + 1]
    const meaning = next?.language === 'ko' ? text(next.text, 200) : ''
    const gap = openRanges(body, texts).find(({ start, end }) =>
      Math.min(end, line.end) - Math.max(start, line.start) >= 0.15)
    if (!gap) return false
    const start = Math.max(gap.start, line.start)
    const end = Math.min(gap.end, Math.max(line.end, meaning ? next.end : line.end, start + 1.2), start + 3)
    const phrase = text(line.text, 200) || topic
    const params = repeatScene
      ? { question: meaning || '방금 표현을 떠올려 보세요.', answer: phrase, revealAt: Math.min(1, (end - start) / 2) }
      : { expression: phrase, meaning: meaning || '한 번 소리 내어 읽어 보세요.' }
    if (!add(repeatScene ? 'expr.quiz' : 'expr.card', start, end, params)) return false
    texts.push({ start, end })
    return true
  }
  // 필수 영어 표현과 재등장을 일반 표현 카드보다 먼저 배치한다.
  if (repeat) expression(repeat, true)
  if (first) expression(first, false)
  for (const line of english.filter((line) => line !== first && line !== repeat)) {
    if (texts.length >= 3 || items.length >= reelSceneBounds(duration).max - 1) break
    if (lines[lines.indexOf(line) + 1]?.language === 'ko') expression(line, false)
  }
  const free = openRanges(body, texts).sort((a, b) => (b.end - b.start) - (a.end - a.start))[0]
  if (free && free.end - free.start >= 0.15) {
    const length = Math.min(2, (free.end - free.start) * 0.65)
    const start = free.start + (free.end - free.start - length) / 2
    if (add('full.title-card', start, start + length, { title: topic, subtitle: '오늘 기억할 한 문장' })) {
      texts.push({ start, end: start + length })
    }
  }
  if (keyword) add('cta.comment', body.end, duration, { keyword })
  else add('cta.follow', body.end, duration)
  const { min, max } = reelSceneBounds(duration)
  for (let start = 7; start + 3 <= body.end + 1e-9 && items.length - 1 < max; start += 7) {
    add('camera.zoom-in', start, start + 3)
  }
  while (items.length - 1 < min) {
    const gap = openRanges(body, texts).sort((a, b) => (b.end - b.start) - (a.end - a.start))[0]
    if (!gap || gap.end - gap.start < 0.45) break
    const length = Math.min(2, (gap.end - gap.start) / 2)
    const start = gap.start + (gap.end - gap.start - length) / 2
    const line = lines.find((line) => line.start <= start && start < line.end)
    if (!add('fx.highlight', start, start + length, { text: text(line?.text ?? topic, 80) || topic })) break
    texts.push({ start, end: start + length })
  }
  return {
    schemaVersion: 1, kind: 'reel', seed: 0, output: { width: 1080, height: 1920, fps: 30 },
    source: { kind: 'analysis', path: '', durationSec: duration },
    theme: { preset: brief.look ?? 'clean' }, sfx: true, items,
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
    'card.cta': { headline: '한 문장 더 연습해요', keyword: mark(keyword || '영어 표현', 60), guide: '표현을 저장하고 소리 내어 읽어 보세요.' },
  }
  return {
    schemaVersion: 1, kind: 'cardnews', title, theme: { preset: brief.look ?? 'clean' }, ...(keyword && { keyword }),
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
