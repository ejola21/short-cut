import type { PlanItem, SceneCatalogEntry } from '@short-cut/schema'
import { fittedLabelSize } from '../../../../../../packages/scenes/_kit/fit-label.mjs'
import { overlaps } from './beats.ts'
import type { ComposeInput, ScriptLine } from './rules.ts'

const compact = (text: string) => text.normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '')
const chunks = (text: string) => text.split(/[|\n]/u).map((part) => part.trim()).filter(Boolean)
const words = (text: string) => text.replace(/[{}?!.,:;|~"“”]/gu, ' ').trim().split(/\s+/u).filter(Boolean)

function nearlySame(left: string, right: string) {
  const a = compact(left), b = compact(right)
  if (!a || !b) return false
  if (a === b) return true
  if (a.length >= 4 && b.includes(a) && (words(left).length >= 2 || a.length >= b.length * .7)) return true
  if (Math.min(a.length, b.length) < 5 || Math.min(a.length, b.length) / Math.max(a.length, b.length) < .75) return false
  const pairs = (s: string) => Array.from({ length: s.length - 1 }, (_, i) => s.slice(i, i + 2))
  const remaining = pairs(b)
  let shared = 0
  for (const pair of pairs(a)) {
    const index = remaining.indexOf(pair)
    if (index >= 0) { shared++; remaining.splice(index, 1) }
  }
  return 2 * shared / (a.length + b.length - 2) >= .77
}

export function repeatsCaption(copy: string, item: Pick<PlanItem, 'start' | 'end'>, lines: ScriptLine[]) {
  return lines.some((line) => {
    if (!overlaps(item, line)) return false
    const tokens = words(line.text)
    const phrases = [line.text, ...tokens.flatMap((_, i) => [2, 3].map((count) => tokens.slice(i, i + count).join(' ')))]
    return chunks(copy).some((part) => phrases.some((phrase) => nearlySame(part, phrase)))
  })
}

const genericHook = /^(?:잠깐|잠시|잠깐만|주목|안녕하세요|오늘의포인트|핵심보기|오늘의이야기|지금|중요|꿀팁)$/u
const nounParticle = /(?:으로부터|에서부터|에게서|으로|에서|까지|부터|에게|라고|를|의|에)$/u

// Final ㄴ/ㄹ may also belong to a noun (시간, 선물). A case-marked use in
// the transcript is evidence for that noun. Prefer another ending if ambiguous.
const nounEndings = new Set(['날', '일', '달', '말', '길', '물', '돈', '분', '원', '시간', '표현', '사진',
  '댓글', '질문', '선물', '비율', '확률', '저장률', '전환율', '오늘', '내일', '매일', '기준', '순간', '할인'])
export function unfinishedPhrase(copy: string, lines: ScriptLine[]) {
  const last = copy.replace(/[^가-힣a-zA-Z0-9%]+$/u, '').match(/[가-힣]+$/u)?.[0]
  if (!last || nounEndings.has(last)) return false
  const final = (last.charCodeAt(last.length - 1) - 0xac00) % 28
  if (![4, 8].includes(final)) return false
  return !lines.some(({ text }) => words(text).some((word) =>
    word !== last && word.replace(/(?:에서|으로|에게|까지|부터|은|는|이|가|을|를|에|의|도|만)$/u, '') === last))
}

export function fitPhrase(copy: string, maximum: number) {
  if (copy.length <= maximum) return copy
  return copy.slice(0, maximum + 1).replace(/\S*$/u, '').trimEnd()
}

function phraseChoices(line: string, topic: boolean, lines: ScriptLine[]) {
  const tokens = words(line)
  const choices: string[] = []
  if (topic && !/[.!?]$/u.test(line) && tokens.length >= 2) choices.push(tokens.slice(-2).join(' '))
  for (const [i, word] of tokens.entries()) {
    // End at an attested noun or at the end of the utterance. Keep adjacent
    // modifiers with their noun and never concatenate non-adjacent stems.
    if (/^(?:먼저|그다음|마지막으로|첫째|둘째|셋째)$/u.test(word)) continue
    const noun = nounParticle.test(word) ? word.replace(nounParticle, '') :
      /(?:물|글|률|록|션|름|명|법)[은을]$/u.test(word) ? word.slice(0, -1) : undefined
    const nominal = noun ?? ((topic || i === tokens.length - 1) ? word : undefined)
    if (!nominal || [...nominal].length < 2 || /^\d/u.test(nominal) || unfinishedPhrase(nominal, lines)) continue
    if (i && (topic || unfinishedPhrase(tokens[i - 1], lines))) choices.push(tokens[i - 1] + ' ' + nominal)
    choices.push(nominal)
  }
  return choices
}

export function transcriptCopy(item: Pick<PlanItem, 'start' | 'end'>, input: ComposeInput) {
  const distance = (line: ScriptLine) => Math.max(line.start - item.end, item.start - line.end, 0)
  const lines = [...input.lines].sort((a, b) => distance(a) - distance(b))
  const topic = phraseChoices(input.brief.topic ?? '', true, input.lines)
  const choices = [input.brief.keyword, ...topic, ...lines.flatMap((line) => phraseChoices(line.text, false, input.lines))]
  return choices.find((copy) => copy && copy.length <= 10 && lines.some(({ text }) => text.includes(copy)) &&
    !unfinishedPhrase(copy, lines) && !repeatsCaption(copy, item, lines)) ?? ''
}

export function shortEffectCopy(source: string, item: Pick<PlanItem, 'start' | 'end'>, input: ComposeInput, hook = false) {
  const distance = (line: ScriptLine) => Math.max(line.start - item.end, item.start - line.end, 0)
  const nearby = input.lines.find((line) => overlaps(item, line)) ??
    [...input.lines].sort((a, b) => distance(a) - distance(b)).find((line) => distance(line) < 6)
  const local = nearby?.text
  const seeds = hook ? [input.brief.topic, local] : [source, local, input.brief.topic]
  const choices = seeds.flatMap((line) => {
    if (!line) return []
    return phraseChoices(line, line === input.brief.topic, input.lines)
  })
  if (hook) choices.push('오늘의 포인트', '핵심 미리보기')
  else choices.push('핵심 포인트', '한눈에 정리', '기억할 점')
  return choices.find((copy) => !unfinishedPhrase(copy, input.lines) && [...compact(copy)].length >= 2 && [...compact(copy)].length <= 8 &&
    !repeatsCaption(copy, item, input.lines) && (!hook || !genericHook.test(compact(copy)) && !nearlySame(copy, input.lines[0]?.text ?? ''))) ?? '핵심 보기'
}

export const minHandwritingPx = 48
export function handwritingFits(item: PlanItem) {
  const { sceneId, params } = item
  if (!['prop.sticky-notes', 'prop.scribble'].includes(sceneId) || typeof params.text !== 'string') return true
  const text = params.text
  if (sceneId === 'prop.scribble') return fittedLabelSize(text, 81, 302.4, 2) >= minHandwritingPx
  const size = 1080 * (typeof params.size === 'number' ? params.size : .3)
  const notes = text.split('|').map((part) => part.trim()).filter(Boolean)
  // Extra notes enter the variable-scale face band. The first two have a fixed settled scale.
  return notes.length <= 2 && notes.every((note) => fittedLabelSize(note, size * .2, size * .8, 3) >= minHandwritingPx)
}

export function effectSlots(scene: SceneCatalogEntry | undefined, item: PlanItem) {
  if (!scene || scene.kind !== 'overlay' || !/^(?:title|fx|prop|ui|full|motion)\./u.test(scene.id)) return []
  return scene.textSlots.filter((slot) => !slot.includes('[]') && !(item.sceneId === 'motion.m29' && slot === 'l1') && typeof item.params[slot] === 'string')
}

export function effectCopyTooLong(item: PlanItem, slot: string, copy: string) {
  return /^(?:title\.|fx\.highlight$|prop\.(?:sticky-notes|scribble|emoji-stickers)$|full\.title-card$)/u.test(item.sceneId) &&
    ['text', 'title', 'subtitle', 'sub'].includes(slot) && !/\d/u.test(copy) &&
    chunks(copy).some((part) => [...compact(part)].length > 10 && words(part).length > 2)
}

export function polishEffectCopy(item: PlanItem, scene: SceneCatalogEntry | undefined, input: ComposeInput, hook = false, topicAccent = false) {
  let repeated = false, lengthy = false
  const notes = !handwritingFits(item)
  const keyword = input.brief.keyword?.trim()
  for (const slot of effectSlots(scene, item)) {
    const copy = item.params[slot]
    if (typeof copy !== 'string' || !copy.trim() || /\d/u.test(copy) ||
        (keyword && item.end === input.duration && copy.includes(keyword))) continue
    const repeatedHere = repeatsCaption(copy, item, input.lines)
    const genericTitle = hook && ['text', 'title'].includes(slot) && genericHook.test(compact(copy))
    const longHere = effectCopyTooLong(item, slot, copy) || (hook && slot === 'text' && [...compact(copy)].length > 10)
    if (!repeatedHere && !longHere && !genericTitle) continue
    item.params[slot] = [...new Set(chunks(copy).map((part) => {
      if (repeatsCaption(part, item, input.lines)) return shortEffectCopy(part, item, input, hook)
      if (effectCopyTooLong(item, slot, part)) return topicAccent ? fitPhrase(part, 10) : shortEffectCopy(part, item, input, hook)
      return hook && (longHere || genericTitle) ? shortEffectCopy(part, item, input, hook) : part
    }))].join('|')
    repeated ||= repeatedHere
    lengthy ||= longHere || genericTitle
  }
  if (notes && !handwritingFits(item)) {
    item.params.text = shortEffectCopy(String(item.params.text ?? ''), item, input)
    if (item.sceneId === 'prop.sticky-notes' && !handwritingFits(item)) item.params.size = .32
    if (!handwritingFits(item)) item.params.text = '핵심'
  }
  return { repeated, lengthy, handwriting: notes }
}
