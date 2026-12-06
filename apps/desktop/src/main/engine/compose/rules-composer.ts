import type { Deck, Plan, PlanItem } from '@short-cut/schema'
import type { ComposeInput } from './rules.ts'
import { emphasisWords } from './rules.ts'

const text = (value: string, max: number) => Array.from(value.replace(/[^\t\r\n\x20-\x7E\u3131-\u3163\uac00-\ud7a3‘’“”…「」·–—]/gu, ' ').replace(/[{}]/gu, '').trim()).slice(0, max).join('')
const mark = (value: string, max: number) => `{${text(value, max - 2)}}`

export function composeReelByRules({ lines, brief, duration }: ComposeInput): Plan {
  const items: PlanItem[] = []
  function add(sceneId: string, start: number, end: number, params: PlanItem['params'] = {}) {
    if (end - start + 1e-9 < 0.15) return
    items.push({ id: `item-${items.length + 1}`, sceneId, start, end, layer: 'front', params })
  }
  const hookEnd = Math.min(duration, 2.5)
  const keyword = text(brief.keyword ?? '', 60)
  const ctaStart = keyword ? Math.max(hookEnd, duration - 3) : duration
  add('caption.basic', 0, duration, { emphasis: emphasisWords(lines) })
  add('title.hook', 0, hookEnd, { text: text(lines.find(({ text }) => text.trim())?.text || brief.topic || '오늘의 영어 표현', 20) })
  let cards = 0, nextStart = hookEnd
  for (let index = 0; index + 1 < lines.length && cards < 3; index++) {
    const first = lines[index], second = lines[index + 1]
    if (first.language !== 'en' || second.language !== 'ko' || !first.text.trim() || !second.text.trim()) continue
    const start = Math.max(nextStart, first.start), end = Math.min(ctaStart, second.end)
    if (end - start < 0.15) continue
    add('expr.card', start, end, { expression: text(first.text, 200), meaning: text(second.text, 200) })
    cards++
    nextStart = end
  }
  if (keyword) add('cta.comment', ctaStart, duration, { keyword })
  for (let start = 7; start + 3 <= ctaStart + 1e-9; start += 7) add('camera.zoom-in', start, start + 3)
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
    'card.cta': { headline: '한 문장 더 연습해요', keyword: mark(keyword || '영어 표현', 60), guide: '표현을 저장하고 소리 내어 읽어 보세요.' },
  }
  return {
    schemaVersion: 1, kind: 'cardnews', title, theme: { preset: brief.look ?? 'clean' }, ...(keyword && { keyword }),
    slides: template.slides.map(({ id, cardId }) => ({ id, cardId, params: values[cardId] })),
  }
}
