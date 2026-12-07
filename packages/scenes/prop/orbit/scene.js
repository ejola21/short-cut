import { easeOutCubic } from '../../_kit/ease.mjs'
import { centered, facePixels, fade, frame, seekView } from '../../_kit/ui.mjs'
import { photo } from '../../_kit/reel-photos.mjs'

export function create(root, ctx) {
  const plane = frame(root, ctx)
  const { width, height } = ctx.size
  const { count, size, speed, part } = ctx.params
  const cards = Array.from({ length: count }, (_, i) => photo(plane, ctx, i, width * size))
  return seekView(root, (t) => {
    const face = facePixels(ctx, t)
    const k = easeOutCubic(t / 0.4)
    const order = cards.map((card, i) => {
      const angle = i * Math.PI * 2 / count + t * speed
      return { card, angle, depth: Math.sin(angle) }
    }).sort((a, b) => a.depth - b.depth)
    order.forEach(({ card, angle, depth }, i) => {
      const front = depth >= 0
      card.style.zIndex = String(i)
      centered(card, face.x + width * 0.38 * k * Math.cos(angle), face.y + face.w * 0.5 + Math.max(face.w * 1.35, height * 0.09) * depth,
        (0.90 + 0.12 * depth) * (0.5 + 0.5 * k), -6 * Math.cos(angle),
        front === (part === 'front') ? fade(t, ctx.duration, 0.15, 0.25) : 0)
    })
  })
}
