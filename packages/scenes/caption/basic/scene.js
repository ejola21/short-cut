import { captionAnchor } from '../../_kit/safe-area.mjs'

import { captionEmphasis, captionInk, makeChunks } from '../../_kit/captions.mjs'
import { themedCaption } from '../../_kit/themed-caption.mjs'

export function create(root, ctx) {
  if (ctx.theme?.captionStyle) return themedCaption(root, ctx)
  const caption = document.createElement('span')
  caption.className = 'caption'
  root.append(caption)
  const chunks = makeChunks(ctx.transcript?.words ?? [], ctx.params.wordsPerChunk ?? 3)
  const emphasized = captionEmphasis(ctx.params)
  const fontSize = ctx.size.width * (ctx.params.size ?? 0.066)
  caption.style.fontSize = `${fontSize}px`
  const accent = ctx.theme?.customAccent ? 'var(--sc-accent-on-surface, #FFE14D)' : 'var(--sc-accent, #FFE14D)'
  caption.style.setProperty('--emphasis-color', ctx.params.emphasisColor ?? accent)
  let displayed
  return {
    ready: Promise.resolve(),
    seek(t) {
      const chunk = chunks.find(({ start, end }) => start <= t && t < end)
      if (displayed !== chunk) {
        displayed = chunk
        caption.replaceChildren(...(chunk?.words.flatMap((text, index) => {
          const word = document.createElement('span')
          const inline = chunk.inline[index]
          const ink = captionInk(word, text, inline)
          if (inline || emphasized(text)) for (const part of ink) part.className = 'emphasis'
          return index ? [' ', word] : [word]
        }) ?? []))
      }
      if (ctx.layout) {
        Object.assign(caption.style, { left: '50%', top: '50%', maxWidth: '100%',
          fontSize: `${fontSize * ctx.layout.scale}px` })
        if (ctx.measureInk) caption.style.background = 'transparent'
        caption.hidden = !chunk
        return
      }
      const face = ctx.face(t)
      const margin = fontSize / ctx.size.height
      const anchor = captionAnchor(face, margin)
      caption.hidden = !chunk || anchor === undefined
      caption.style.top = `${(anchor ?? 0.83) * 100}%`
    },
  }
}
