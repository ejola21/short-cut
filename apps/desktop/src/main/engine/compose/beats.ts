import type { ComposeBeat } from '@short-cut/schema'
import type { ScriptLine } from './rules.ts'

type Range = Pick<ScriptLine, 'start' | 'end'>
export type BeatLine = ScriptLine & { beats: ComposeBeat[] }
export const overlaps = (a: Range, b: Range) => a.start < b.end - 1e-6 && b.start < a.end - 1e-6

const digits = /(?<![\p{L}\d])[+-]?(?:\d{1,3}(?:,\d{3})+|\d+)(?:\.\d+)?(?:[%KkMmBb](?![a-z])|\s*만(?![가-힣])|\s*억(?![가-힣]))?(?!\d|\s*(?:단계|번째|번(?:째|\s*항목)|월\s+\d))/gu
const korean = /(?<![가-힣])(한|두|세|네|다섯|여섯|일곱|여덟|아홉|열|스무)\s*(개|배|퍼센트|만|원|초|분|일|명|회|번)(?!째)/gu
const cardinal = ['한','두','세','네','다섯','여섯','일곱','여덟','아홉','열']
export function displayedNumbers(text: string) {
  return Array.from(text.matchAll(/(?<![a-z\d])[+-]?(?:\d{1,3}(?:,\d{3})+|\d+)(?:\.\d+)?(?:[%KkMmBb](?![a-z])|\s*[만억](?![가-힣]))?/giu), ([token]) => {
    const unit = token.at(-1)?.toLowerCase() ?? ''
    const scale = ({ k: 1e3, m: 1e6, b: 1e9, 만: 1e4, 억: 1e8 })[unit as 'k'] ?? 1
    return { token, value: Number(token.replaceAll(',', '').replace(/[ %kmb만억]+$/giu, '')) * scale }
  })
}
export function scriptNumbers(text: string) {
  const numbers = Array.from(text.matchAll(digits)).flatMap(([token]) => displayedNumbers(token))
  for (const [, numeral, unit] of text.matchAll(korean)) {
    const base = numeral === '스무' ? 20 : cardinal.indexOf(numeral) + 1
    numbers.push({ token: unit === '퍼센트' ? `${base}%` : String(unit === '만' ? base * 10000 : base),
      value: unit === '만' ? base * 10000 : base })
  }
  return numbers.filter(({ value }) => Number.isFinite(value))
}

const listMarker = /첫째|둘째|셋째|넷째|첫\s*번째|[두세네]\s*번째|\d\s*단계|먼저|그\s*다음|마지막으로|[두세네]\s*가지/u
const comparison = /\b(?:vs|versus|before|after)\b|보다|대신|말고|차이|전\s*[\/·과]\s*후|아니라|틀린|맞는/iu

export function scriptBeats(lines: ScriptLine[], duration: number): BeatLine[] {
  const spoken = lines.filter(({ text }) => text.trim())
  const firstEnglish = spoken.findIndex(({ language }) => language === 'en')
  const seen = new Set<string>()
  let repeated = false
  return spoken.map((line, i) => {
    const { text, language, start, end } = line
    const beats: ComposeBeat[] = []
    if (i === 0 && start < 3) beats.push('hook')
    if (i === firstEnglish) beats.push('expression')
    const expression = text.toLowerCase().replace(/[^a-z0-9]+/gu, ' ').trim()
    if ((language === 'en' && !repeated && seen.has(expression)) || (language === 'ko' && spoken[i - 1]?.language === 'en')) {
      beats.push('example')
      if (language === 'en') repeated = true
    }
    if (language === 'en' && expression) seen.add(expression)
    if (comparison.test(text)) beats.push('compare')
    if (scriptNumbers(text).length) beats.push('number')
    if (listMarker.test(text) && [spoken[i - 1], spoken[i + 1]].some((other) => other && listMarker.test(other.text))) beats.push('list')
    if (end > duration - 5) beats.push('cta')
    if (!beats.length && end - start >= 2) beats.push('emphasis')
    return { ...line, beats }
  })
}

export function beatRanges(lines: BeatLine[], beat: ComposeBeat) {
  const groups: BeatLine[][] = []
  let previous: BeatLine[] | undefined
  for (const line of lines) {
    if (!line.beats.includes(beat)) { previous = undefined; continue }
    if (beat !== 'list' || !previous) { previous = []; groups.push(previous) }
    previous.push(line)
  }
  return groups.map((group) => ({ start: group[0].start, end: group.at(-1)!.end, lines: group }))
}
