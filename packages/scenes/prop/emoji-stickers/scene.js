import { back } from '../../_kit/ease.mjs'
import { emojiUrl } from '../../_kit/emoji/index.mjs'
import { centered, clamp, element, facePixels, fade, frame, parts, seekView } from '../../_kit/ui.mjs'

export function create(root, ctx) {
  const plane = frame(root, ctx, true)
  const { width, height } = ctx.size
  const size = width * ctx.params.size
  const icons = parts(ctx.params.text).map((glyph) => {
    const src = emojiUrl(glyph)
    if (!src) return undefined
    const img = element(plane, { width: `${size}px`, height: `${size}px` }, undefined, 'img')
    img.src = src
    img.alt = glyph
    return img
  })
  return seekView(root, (t) => {
    const face = facePixels(ctx, t)
    icons.forEach((icon, i) => {
      if (!icon) return
      const k = back((t - 0.1 - i * 0.1) / 0.35)
      const a = Math.PI * (1.05 - 1.1 * i / Math.max(1, icons.length - 1))
      const r = face.w * 1.5
      const inset = width * .12 + size * .67
      const x = clamp(face.x + r * Math.cos(a), inset, width - inset)
      const y = clamp(face.y - face.w * .2 - r * .8 * Math.sin(a), size * .8, height * .8 - size * .62)
      centered(icon, x, y + Math.sin(t * 2.5 + i) * size * .06, k, -(i % 2 * 2 - 1) * 12 * k, clamp(k * 2) * fade(t, ctx.duration))
    })
  })
}
