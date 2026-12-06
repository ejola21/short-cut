const edgeQuotes = /^['"“”‘’「」()]+|['"“”‘’「」()]+(?=[.!?…~]*$)/gu
const sentenceEnd = /[.!?…][~]*$/u
const latin = /\p{Script=Latin}/u

function displayText(text) {
  return text.trim().replace(edgeQuotes, '').replace(/['"“”‘’「」()]+(?=[가-힣])/gu, '')
    .replace(/[. …]{2,}$/u, '…').replace(/~{2,}$/u, '~').trim()
}

const wordKey = (text) => displayText(text).normalize('NFKC').toLowerCase().replace(/[.!?…~]+$/u, '')

function makeChunks(words, limit) {
  const chunks = []
  let chunk
  for (const word of words) {
    const text = displayText(word.text)
    if (!text) continue
    if (!chunk || chunk.words.length >= limit || word.start - chunk.end > 0.4 + 1e-9 || sentenceEnd.test(chunk.words.at(-1))) {
      chunk = { start: word.start, end: word.end, words: [] }
      chunks.push(chunk)
    }
    chunk.end = word.end
    chunk.words.push(text)
  }
  return chunks.map((entry, index) => ({ ...entry, end: Math.min(entry.end + 0.3, chunks[index + 1]?.start ?? Infinity) }))
}

export function create(root, ctx) {
  const caption = document.createElement('span')
  caption.className = 'caption'
  root.append(caption)
  const chunks = makeChunks(ctx.transcript?.words ?? [], ctx.params.wordsPerChunk ?? 3)
  const emphasis = new Set((ctx.params.emphasis ?? []).map(wordKey))
  const autoLatin = (ctx.params.autoEmphasis ?? 'latin') === 'latin'
  const fontSize = ctx.size.width * (ctx.params.size ?? 0.066)
  caption.style.fontSize = `${fontSize}px`
  caption.style.setProperty('--emphasis-color', ctx.params.emphasisColor ?? '#FFE14D')
  let displayed
  return {
    ready: Promise.resolve(),
    seek(t) {
      const chunk = chunks.find(({ start, end }) => start <= t && t < end)
      if (displayed !== chunk) {
        displayed = chunk
        caption.replaceChildren(...(chunk?.words.flatMap((text, index) => {
          const word = document.createElement('span')
          word.textContent = text
          if (emphasis.has(wordKey(text)) || (autoLatin && latin.test(text))) word.className = 'emphasis'
          return index ? [' ', word] : [word]
        }) ?? []))
      }
      const face = ctx.face(t)
      const margin = fontSize / ctx.size.height
      const overlaps = (anchor) => face && Math.abs(face.cy - anchor) < face.h / 2 + margin
      const anchor = [0.83, 0.16, 0.5].find((candidate) => !overlaps(candidate))
      caption.hidden = !chunk || anchor === undefined
      caption.style.top = `${(anchor ?? 0.83) * 100}%`
    },
  }
}
