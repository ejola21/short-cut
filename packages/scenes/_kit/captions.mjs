const edgeQuotes = /^['"“”‘’「」()]+|['"“”‘’「」()]+(?=[.!?…~]*$)/gu
const sentenceEnd = /[.!?…][~]*$/u
const latin = /\p{Script=Latin}/u

function displayText(text) {
  return text.trim().replace(edgeQuotes, '').replace(/['"“”‘’「」()]+(?=[가-힣])/gu, '')
    .replace(/[. …]{2,}$/u, '…').replace(/~{2,}$/u, '~').trim()
}

const wordKey = (text) => displayText(text).normalize('NFKC').toLowerCase().replace(/[.!?…~]+$/u, '')

export function makeChunks(words, limit) {
  const chunks = []
  let chunk
  for (const word of words) {
    const text = displayText(word.text)
    if (!text) continue
    if (!chunk || chunk.words.length >= limit || word.start - chunk.end > 0.4 + 1e-9 || sentenceEnd.test(chunk.words.at(-1))) {
      chunk = { start: word.start, end: word.end, words: [], starts: [] }
      chunks.push(chunk)
    }
    chunk.end = word.end
    chunk.words.push(text)
    chunk.starts.push(word.start)
  }
  return chunks.map((entry, index) => ({ ...entry, end: Math.min(entry.end + 0.3, chunks[index + 1]?.start ?? Infinity) }))
}

export function captionEmphasis(params) {
  const emphasis = new Set((params.emphasis ?? []).map(wordKey))
  const autoLatin = (params.autoEmphasis ?? 'latin') === 'latin'
  return (text) => emphasis.has(wordKey(text)) || (autoLatin && latin.test(text))
}

export function transcriptWindow(transcript, { start, end }) {
  const clip = (entry) => ({
    ...entry, start: Math.max(start, entry.start) - start, end: Math.min(end, entry.end) - start,
  })
  const overlaps = (entry) => entry.start < end && entry.end > start
  const source = transcript?.segments ?? []
  return {
    words: source.flatMap((segment) => segment.words).filter(overlaps).map(clip),
    segments: source.filter(overlaps).map((segment) => ({
      ...clip(segment), words: segment.words.filter(overlaps).map(clip),
    })),
  }
}
