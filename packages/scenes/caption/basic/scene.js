export function create(root, ctx) {
  const caption = document.createElement('span')
  root.append(caption)
  const words = ctx.transcript?.words ?? []
  const fontSize = ctx.size.width * (ctx.params.size ?? 0.066)
  caption.style.fontSize = `${fontSize}px`
  return {
    ready: Promise.resolve(),
    seek(t) {
      const word = words.find(({ start, end }) => start <= t && t < end)
      caption.hidden = !word
      caption.textContent = word?.text ?? ''
      const face = ctx.face(t)
      const margin = fontSize / ctx.size.height
      const overlaps = (anchor) => face && Math.abs(face.cy - anchor) < face.h / 2 + margin
      const anchor = [0.83, 0.16, 0.5].find((candidate) => !overlaps(candidate))
      caption.hidden ||= anchor === undefined
      caption.style.top = `${(anchor ?? 0.83) * 100}%`
    },
  }
}
