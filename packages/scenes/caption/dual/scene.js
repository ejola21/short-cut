import { panel } from '../../_kit/panel.mjs'
import { captionAppearance } from '../../_kit/themed-caption.mjs'
import { fittedEmphasis } from '../../_kit/emphasis.mjs'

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
        const inlineColor = ctx.theme?.captionStyle && ctx.theme.captionStyle !== 'box'
          ? 'var(--sc-accent-on-video)' : 'var(--sc-accent-on-surface)'
        const primary = caption.line(segment.text, { body: Boolean(ctx.theme?.captionStyle), height: meaning ? 124 : 218, inlineColor })
        if (meaning) caption.line(meaning.text, { body: true, size: 46, height: 76, inlineColor })
        if (ctx.theme?.captionReveal === 'words' && segment.words?.length) {
          const parts = primary.textContent.split(/(\s+)/u)
          let index = 0
          const emphasis = fittedEmphasis(segment.text, parts)
          spoken = parts.map((part, position) => {
            if (!part || /^\s+$/u.test(part)) return part
            const word = document.createElement('span')
            for (const run of emphasis[position]) {
              if (!run.accent) word.append(run.text)
              else {
                const mark = document.createElement('span')
                mark.textContent = run.text
                mark.style.color = inlineColor
                word.append(mark)
              }
            }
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
