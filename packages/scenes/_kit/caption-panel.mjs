import { captionEmphasis, makeChunks } from './captions.mjs'
import { panel } from './panel.mjs'
import { themedCaption } from './themed-caption.mjs'

export function chunkCaption(root, ctx, pop) {
  if (ctx.theme?.captionStyle) return themedCaption(root, ctx)
  const { params } = ctx
  const words = ctx.transcript?.words ?? []
  const chunks = makeChunks(words, params.wordsPerChunk ?? 3)
  const emphasized = captionEmphasis(params)
  const caption = panel(root, ctx, { height: 196, boxed: !pop })
  let current
  let wordsInLine = []
  return {
    ready: Promise.resolve(),
    seek(t) {
      const chunk = chunks.find(({ start, end }) => t >= start && t < end)
      caption.element.style.display = chunk ? 'grid' : 'none'
      if (!chunk) return
      caption.avoidFace(t)
      if (chunk !== current) {
        current = chunk
        caption.element.replaceChildren()
        if (!pop) {
          caption.line(chunk.words.join(' '), { body: true, height: 150 })
        } else {
          const line = caption.line(chunk.words.join(' '), { body: true, height: 143 })
          const fittedLines = line.textContent.split('\n')
          line.style.whiteSpace = 'pre'
          line.replaceChildren()
          let index = 0
          wordsInLine = fittedLines.flatMap((fittedLine, row) => {
            if (row) line.append('\n')
            return fittedLine.split(' ').map((text, column) => {
              if (column) line.append(' ')
              const start = chunk.starts[index++]
              const word = document.createElement('span')
              const highlight = emphasized(text)
              word.textContent = text
              if (highlight) {
                word.style.color = params.emphasisColor ?? (ctx.theme?.customAccent ? 'var(--sc-accent-on-video)' : '#FFE14D')
                word.style.display = 'inline-block'
              }
              line.append(word)
              return { word, highlight, start }
            })
          })
        }
      }
      for (const { word, highlight, start } of wordsInLine) {
        if (!highlight) continue
        const since = t - start
        const scale = since >= 0 && since < 0.2 ? 1 + 0.2 * (1 - since / 0.2) ** 2 : 1
        word.style.transform = `scaleY(${scale})`
      }
    },
  }
}
