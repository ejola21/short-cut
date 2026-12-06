import type { CutList, CutSpan, Transcript } from '@short-cut/schema'
import { cutDefaults } from './cut-params.ts'
import type { CutParams } from './cut-params.ts'

type Cut = CutList['cuts'][number]
const epsilon = 1e-7
export const wholeSourceMessage = '자를 곳을 정하지 못해 원본을 그대로 남겼어요'
const normalized = (text: string) => text.normalize('NFC').toLowerCase().replace(/[^\p{L}\p{N}]/gu, '')

function similarity(left: string, right: string) {
  const length = Math.max(left.length, right.length)
  if (!length) return 0
  let row = Array.from({ length: right.length + 1 }, (_, i) => i)
  for (let i = 1; i <= left.length; i++) {
    const next = [i]
    for (let j = 1; j <= right.length; j++) {
      next.push(Math.min(next[j - 1] + 1, row[j] + 1, row[j - 1] + Number(left[i - 1] !== right[j - 1])))
    }
    row = next
  }
  return 1 - row[right.length] / length
}

function complement(cuts: Cut[], duration: number): CutSpan[] {
  const keeps: CutSpan[] = []
  let start = 0
  for (const cut of cuts) {
    if (cut.start > start) keeps.push({ start, end: cut.start })
    start = cut.end
  }
  if (duration > start) keeps.push({ start, end: duration })
  return keeps
}

// 앞서 적용한 규칙의 사유를 보존하고, 새 규칙은 아직 자르지 않은 구간을 채운다.
function addCut(cuts: Cut[], cut: Cut) {
  let start = cut.start
  const additions: Cut[] = []
  for (const existing of cuts) {
    if (existing.end <= start) continue
    if (existing.start >= cut.end) break
    if (existing.start > start) additions.push({ ...cut, start, end: existing.start })
    start = existing.end
  }
  if (start < cut.end) additions.push({ ...cut, start })
  cuts.push(...additions)
  cuts.sort((a, b) => a.start - b.start)
}

export function fullCutList(duration: number, params: Record<string, unknown> = {}): CutList {
  return {
    schemaVersion: 1, sourceDurationSec: duration, keeps: [{ start: 0, end: duration }],
    cuts: [], params, outputDurationSec: duration,
  }
}

export function planCutResult(
  transcript: Transcript,
  silences: CutSpan[],
  overrides: Partial<CutParams> = {},
) {
  const params = { ...cutDefaults, ...overrides }
  const duration = transcript.durationSec
  const words = transcript.segments.flatMap((segment) => segment.words).sort((a, b) => a.start - b.start)
  if (!words.length) return { cutlist: fullCutList(duration, params), keptWholeSource: false }

  const cuts: Cut[] = []
  const cut = (start: number, end: number, reason: Cut['reason'], detail: string) =>
    addCut(cuts, { start: Math.max(0, start), end: Math.min(duration, end), reason, detail })
  const fillers = new Set(params.fillers.map(normalized))
  const isFiller = (word: typeof words[number]) =>
    word.end - word.start < params.fillerMaxSec - epsilon && fillers.has(normalized(word.text))
  const sentences = transcript.segments.flatMap((segment) => {
    const result: { start: number; end: number; text: string; fillerOnly: boolean }[] = []
    let first = 0
    for (const [i, word] of segment.words.entries()) {
      if (!/[.!?。！？]$/.test(word.text.trim()) && i + 1 < segment.words.length) continue
      const members = segment.words.slice(first, i + 1)
      result.push({ start: members[0].start, end: word.end, text: normalized(members.map((item) => item.text).join(' ')), fillerOnly: members.every(isFiller) })
      first = i + 1
    }
    return result
  }).sort((a, b) => a.start - b.start)
  const signals = new Set(params.retakeSignals.map(normalized))
  for (const [i, current] of sentences.entries()) {
    if (signals.has(current.text)) {
      cut(current.start, current.end, 'retake', '다시 찍기 신호만 말함')
      continue
    }
    if (!current.text || current.fillerOnly) continue
    const later = sentences.slice(i + 1, i + 1 + params.retakeLookahead)
      .find((next) => !signals.has(next.text) && !next.fillerOnly)
    if (!later || later.start - current.start > params.retakeWindowSec) continue
    if (current.text.length >= later.text.length || current.text.length > later.text.length * params.retakeMaxRatio) continue
    const prefix = later.text.slice(0, current.text.length)
    if (similarity(current.text, prefix) + epsilon >= params.retakeSimilarity) {
      cut(current.start, later.start, 'retake', '같은 문장을 다시 말함')
    }
  }

  for (const word of words) {
    if (isFiller(word)) {
      cut(word.start, word.end, 'filler', '짧은 군말')
    }
  }
  cut(0, words[0].start - params.leadPadSec, 'lead_trail', '첫 말 앞의 침묵')
  cut(words.reduce((end, word) => Math.max(end, word.end), 0) + params.trailPadSec, duration, 'lead_trail', '마지막 말 뒤의 침묵')

  const orderedSilences = silences.slice().sort((a, b) => a.start - b.start)
  let silenceIndex = 0
  let spokenUntil = words[0].end
  for (const next of words.slice(1)) {
    while (orderedSilences[silenceIndex]?.end <= spokenUntil) silenceIndex++
    for (let i = silenceIndex; i < orderedSilences.length && orderedSilences[i].start < next.start; i++) {
      const from = Math.max(spokenUntil, orderedSilences[i].start)
      const to = Math.min(next.start, orderedSilences[i].end)
      if (to - from > params.longSilenceSec + epsilon) {
        cut(from + params.silencePadSec, to - params.silencePadSec, 'silence', '단어 사이의 긴 침묵')
      }
    }
    spokenUntil = Math.max(spokenUntil, next.end)
  }
  for (const keep of complement(cuts, duration)) {
    if (keep.end - keep.start < params.minKeepSec - epsilon) {
      cut(keep.start, keep.end, 'silence', '남는 구간이 너무 짧음')
    }
  }
  const keeps = complement(cuts, duration)
  if (!keeps.length) {
    return { cutlist: fullCutList(duration, params), keptWholeSource: true }
  }
  return { cutlist: { ...fullCutList(duration, params), cuts, keeps, outputDurationSec: totalDuration(keeps) }, keptWholeSource: false }
}

export function planCuts(transcript: Transcript, silences: CutSpan[], params?: Partial<CutParams>): CutList {
  return planCutResult(transcript, silences, params).cutlist
}

export const totalDuration = (spans: CutSpan[]) => spans.reduce((sum, span) => sum + span.end - span.start, 0)

export function validPartition(list: CutList) {
  const increasing = (spans: CutSpan[]) => spans.every((span, i) => i === 0 || spans[i - 1].end <= span.start)
  if (!increasing(list.keeps) || !increasing(list.cuts)) return false
  let end = 0
  for (const span of [...list.keeps, ...list.cuts].sort((a, b) => a.start - b.start)) {
    if (span.end <= span.start || Math.abs(span.start - end) > epsilon) return false
    end = span.end
  }
  return Math.abs(list.sourceDurationSec - end) <= epsilon &&
    totalDuration(list.keeps) > 0 && Math.abs(list.outputDurationSec - totalDuration(list.keeps)) <= epsilon
}
