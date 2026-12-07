import { panel } from '../../_kit/panel.mjs'
import { captionAppearance } from '../../_kit/themed-caption.mjs'

export function create(root, ctx) {
  const caption = panel(root, ctx, { height: 268, boxed: true })
  if (ctx.theme?.captionStyle) captionAppearance(caption.element, ctx)
  const segments = ctx.transcript?.segments.filter((segment) => segment.language === 'en') ?? []
  let current
  let spoken = []
  return {
    ready: Promise.resolve(),
    seek(t) {
      const segment = segments.find(({ start, end }) => start <= t && t < end)
      caption.element.style.display = segment ? 'grid' : 'none'
      if (!segment) return
      caption.avoidFace(t)
      if (segment !== current) {
        current = segment
        const meaning = ctx.params.meanings?.find(({ start, end }) => end > start && start < segment.end && end > segment.start)
        caption.element.replaceChildren()
        const primary = caption.line(segment.text, { body: Boolean(ctx.theme?.captionStyle), height: meaning ? 124 : 218 })
        if (meaning) caption.line(meaning.text, { body: true, size: 46, height: 76 })
        if (ctx.theme?.captionReveal === 'words' && segment.words?.length) {
          const parts = primary.textContent.split(/(\s+)/u)
          let index = 0
          spoken = parts.map((part) => {
            if (!part || /^\s+$/u.test(part)) return part
            const word = document.createElement('span')
            word.textContent = part
            word.dataset.start = String(segment.words[Math.min(index++, segment.words.length - 1)].start)
            return word
          })
          primary.replaceChildren(...spoken)
        } else spoken = []
      }
      for (const word of spoken) {
        if (typeof word !== 'string') word.style.opacity = String(Math.max(0, Math.min(1, (t - Number(word.dataset.start) + .03) / .09)))
      }
    },
  }
}
