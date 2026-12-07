import { emphasisRuns, plainEmphasis } from './emphasis.mjs'

const edgeQuotes = /^['"“”‘’「」()]+|['"“”‘’「」()]+(?=[.!?…~]*$)/gu
const sentenceEnd = /[.!?…][~]*$/u
const latin = /\p{Script=Latin}/u

function displayText(text) {
  return text.trim().replace(edgeQuotes, '').replace(/['"“”‘’「」()]+(?=[가-힣])/gu, '')
    .replace(/[. …]{2,}$/u, '…').replace(/~{2,}$/u, '~').trim()
}

const wordKey = (text) => displayText(plainEmphasis(text)).normalize('NFKC').toLowerCase().replace(/[.!?…~]+$/u, '')

function displayWords(words) {
  const source = words.map(({ text }) => text).join(' ')
  if (!source.includes('{')) return words.map(({ text, ...word }) => ({ ...word, text: displayText(text) }))
  const removed = new Set()
  const marked = new Set()
  let start = 0
  for (const { text, accent } of emphasisRuns(source)) {
    const end = start + text.length + (accent ? 2 : 0)
    if (accent) {
      removed.add(start)
      removed.add(end - 1)
      for (let i = start + 1; i < end - 1; i++) marked.add(i)
    }
    start = end
  }
  let offset = 0
  return words.map((word) => {
    const indices = Array.from({ length: word.text.length }, (_, i) => offset + i).filter((index) => !removed.has(index))
    const raw = indices.map((index) => source[index]).join('')
    const text = displayText(raw)
    offset += word.text.length + 1
    if (!indices.some((index) => marked.has(index))) return { ...word, text }
    let previous = 0
    let open = false
    let inline = ''
    for (let i = 0; i < text.length; i++) {
      const index = raw.indexOf(text[i], previous)
      const active = marked.has(indices[index < 0 ? previous : index])
      if (active !== open) inline += active ? '{' : '}'
      open = active
      inline += text[i]
      if (index >= 0) previous = index + 1
    }
    return { ...word, text, inline: inline === text ? undefined : inline + (open ? '}' : '') }
  })
}

export function captionInk(node, text, inline) {
  if (!inline || inline === `{${text}}`) {
    node.textContent = text
    return [node]
  }
  const selected = []
  for (const run of emphasisRuns(inline)) {
    if (!run.accent) node.append(run.text)
    else {
      const mark = document.createElement('span')
      mark.textContent = run.text
      node.append(mark)
      selected.push(mark)
    }
  }
  return selected
}

export function makeChunks(words, limit) {
  const chunks = []
  let chunk
  for (const word of displayWords(words)) {
    const { text, inline } = word
    if (!text) continue
    if (!chunk || chunk.words.length >= limit || word.start - chunk.end > 0.4 + 1e-9 || sentenceEnd.test(chunk.words.at(-1))) {
      chunk = { start: word.start, end: word.end, words: [], starts: [], inline: [] }
      chunks.push(chunk)
    }
    chunk.end = word.end
    chunk.words.push(text)
    chunk.starts.push(word.start)
    chunk.inline.push(inline)
  }
  return chunks.map((entry, index) => ({ ...entry, end: Math.min(entry.end + 0.3, chunks[index + 1]?.start ?? Infinity) }))
}

export function captionEmphasis(params) {
  const emphasis = new Set((params.emphasis ?? []).map(wordKey))
  const autoLatin = (params.autoEmphasis ?? 'latin') === 'latin'
  return (text) => emphasis.has(wordKey(text)) || (autoLatin && latin.test(text))
}

export function timedCaptionEmphasis(params) {
  const normalize = (text) => text.replace(/[\s.,!?…'"()\-]/gu, '').toLowerCase()
  const keys = (params.emphasis ?? []).map(normalize).filter(Boolean)
  return (text) => keys.some((key) => normalize(text).includes(key))
}

export function timedCaptionChunks(segments, maxChars) {
  const chunks = []
  for (const segment of segments) {
    let part
    let length = 0
    for (const word of segment.words) {
      const size = [...word.text].length
      if (!part || length + size > maxChars || word.start - part.end > 0.3 + 1e-9 ||
          /[.?!,]$/u.test(part.words.at(-1).text)) {
        part = { start: word.start - 0.05, end: word.end, words: [] }
        chunks.push(part)
        length = 0
      }
      part.words.push(word)
      part.end = word.end
      length += size
    }
  }
  return chunks.map((chunk, i) => ({ ...chunk, end: Math.min(chunk.end + 0.3, (chunks[i + 1]?.words[0].start ?? Infinity) - 0.02) }))
}

export function sampleCaptionChunks(text, duration) {
  const lines = text?.split('|').map((line) => line.trim()).filter(Boolean) ?? []
  return lines.map((line, index) => {
    const span = duration / lines.length
    const start = index * span
    const end = start + span
    const words = line.split(/\s+/u)
    const step = .8 * span / words.length
    return { start, end, words: words.map((text, i) => ({ text, start: start + i * step, end: start + (i + 1) * step })) }
  })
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
