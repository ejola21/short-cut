import type { CutList, Transcript, TranscriptWord } from '@short-cut/schema'

export function liftCaptionEdits(source: Transcript, original: Transcript, edited: Transcript, before: CutList): Transcript {
  const raw = new Map(original.segments.map((segment) => [segment.id, segment]))
  const changed = new Map(edited.segments.filter((segment) => segment.text !== raw.get(segment.id)?.text)
    .map((segment) => [segment.id, segment]))
  let elapsed = 0
  const spans = before.keeps.map(({ start, end }) => {
    const startOutput = elapsed
    elapsed += end - start
    return { start, end, startOutput, endOutput: elapsed }
  })
  function lift(word: TranscriptWord) {
    const span = spans.find(({ startOutput, endOutput }) => (word.start + word.end) / 2 >= startOutput - 1e-9 &&
      (word.start + word.end) / 2 <= endOutput + 1e-9)
    return span ? [{ ...word, start: span.start + Math.max(0, word.start - span.startOutput),
      end: span.start + Math.min(span.end - span.start, word.end - span.startOutput) }] : []
  }
  return { ...source, segments: source.segments.map((segment) => {
    const revision = changed.get(segment.id)
    if (!revision) return segment
    const words = revision.words.flatMap(lift)
    for (const word of segment.words) {
      if (!spans.some(({ start, end }) => word.start < end && word.end > start)) words.push(word)
    }
    words.sort((a, b) => a.start - b.start)
    return { ...segment, words, text: words.map(({ text }) => text).join(' ') }
  }) }
}
