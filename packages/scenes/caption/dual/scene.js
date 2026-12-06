import { panel } from '../../_kit/panel.mjs'

export function create(root, ctx) {
  const caption = panel(root, ctx, { height: 268, boxed: true })
  const segments = ctx.transcript?.segments.filter((segment) => segment.language === 'en') ?? []
  let current
  return {
    ready: Promise.resolve(),
    seek(t) {
      const segment = segments.find(({ start, end }) => start <= t && t < end)
      caption.element.style.display = segment ? 'grid' : 'none'
      if (!segment) return
      caption.avoidFace(t)
      if (segment === current) return
      current = segment
      const meaning = ctx.params.meanings?.find(({ start, end }) => end > start && start < segment.end && end > segment.start)
      caption.element.replaceChildren()
      caption.line(segment.text, { height: meaning ? 124 : 218 })
      if (meaning) caption.line(meaning.text, { body: true, size: 46, height: 76 })
    },
  }
}
