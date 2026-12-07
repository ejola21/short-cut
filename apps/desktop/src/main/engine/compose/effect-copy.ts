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

const endings = /(?:이에요|예요|해요|하세요|합니다|있어요|없어요|보세요|거예요|돼요|해서|하는|하면|처럼|부터|보다|인데|이라|으로|에서|까지|에게|에는|라고|면서|어요|아요|했어요|같은|말을|이라면)$/u
const generic = /^(?:첫째|둘째|셋째|넷째|먼저|그다음|이제|정말|잠깐|잠시|주목|오늘은|제가|저는|한번|이렇게|그렇게|보면|있을|할|때|것|하는)$/u
const genericHook = /^(?:잠깐|잠시|잠깐만|주목|안녕하세요|오늘의포인트|핵심보기|오늘의이야기|지금|중요|꿀팁)$/u
const particles = /[은는이가을를의에도]$/u

export function shortEffectCopy(source: string, item: Pick<PlanItem, 'start' | 'end'>, input: ComposeInput, hook = false) {
  const distance = (line: ScriptLine) => Math.max(line.start - item.end, item.start - line.end, 0)
  const nearby = input.lines.find((line) => overlaps(item, line)) ??
    [...input.lines].sort((a, b) => distance(a) - distance(b)).find((line) => distance(line) < 6)
  const local = nearby?.text
  const seeds = hook ? [input.brief.topic, local] : [source, local, input.brief.topic]
  const choices = seeds.flatMap((line) => {
    if (!line) return []
    const nouns = words(line).filter((word) => !generic.test(word)).map((word) => {
      const stem = word.replace(endings, '')
      // Keep two-character nouns intact unless the trailing particle is a clear locative.
      return stem.length > 2 || stem.endsWith('에') ? stem.replace(particles, '') : stem
    })
      .filter((word) => [...word].length >= 2 && !/^\d/u.test(word))
    return [...nouns.slice(0, -1).map((word, i) => `${word} ${nouns[i + 1]}`), ...nouns]
  })
  if (hook) choices.push('오늘의 포인트', '핵심 미리보기')
  else choices.push('핵심 포인트', '한눈에 정리', '기억할 점')
  return choices.find((copy) => [...compact(copy)].length >= 2 && [...compact(copy)].length <= 8 &&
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
  return scene.textSlots.filter((slot) => !slot.includes('[]') && typeof item.params[slot] === 'string')
}

export function effectCopyTooLong(item: PlanItem, slot: string, copy: string) {
  return /^(?:title\.|fx\.highlight$|prop\.(?:sticky-notes|scribble|emoji-stickers)$|full\.title-card$)/u.test(item.sceneId) &&
    ['text', 'title', 'subtitle', 'sub'].includes(slot) && !/\d/u.test(copy) &&
    chunks(copy).some((part) => [...compact(part)].length > 10 && words(part).length > 2)
}

export function polishEffectCopy(item: PlanItem, scene: SceneCatalogEntry | undefined, input: ComposeInput, hook = false) {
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
    item.params[slot] = [...new Set(chunks(copy).map((part) =>
      repeatsCaption(part, item, input.lines) || effectCopyTooLong(item, slot, part) || (hook && (longHere || genericTitle))
        ? shortEffectCopy(part, item, input, hook) : part))].join('|')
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
