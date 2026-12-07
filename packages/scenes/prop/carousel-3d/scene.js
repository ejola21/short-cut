import { easeOutCubic } from '../../_kit/ease.mjs'
import { centered, clamp, facePixels, fade, frame, seekView } from '../../_kit/ui.mjs'
import { photo } from '../../_kit/reel-photos.mjs'

export function create(root, ctx) {
  const plane = frame(root, ctx)
  const { width, height } = ctx.size
  const { count, size, turns, part } = ctx.params
  if (!part || part === 'room') {
    return seekView(root, (t) => {
      const face = facePixels(ctx, t)
      plane.style.background = `radial-gradient(ellipse at ${face.x}px ${face.y + height * .15}px,#0002,#000a 72%)`
      plane.style.opacity = String(fade(t, ctx.duration, .3, .25))
    })
  }
  const cards = Array.from({ length: count }, (_, i) => photo(plane, ctx, i * 3, width * size))
  return seekView(root, (t) => {
    const face = facePixels(ctx, t)
    const k = easeOutCubic(t / 0.45)
    const turn = turns * Math.PI * 2 * (1 - (1 - clamp(t / ctx.duration)) ** 2.4)
    const items = cards.map((card, i) => {
      const angle = i * Math.PI * 2 / count + turn
      return { card, angle, depth: Math.cos(angle) }
    }).sort((a, b) => a.depth - b.depth)
    items.forEach(({ card, angle, depth }, i) => {
      const front = depth >= 0
      const scale = (0.89 + 0.17 * depth) * (0.5 + 0.5 * k)
      card.style.zIndex = String(i)
      card.style.scale = `${Math.max(0.06, Math.abs(depth) ** .6)} 1`
      centered(card, face.x + width * 0.56 * k * Math.sin(angle), face.y + face.w * 1.8 + height * 0.07 * depth,
        scale, 0, front === (part === 'front') ? fade(t, ctx.duration, .12, .25) * (front ? 1 : .65) : 0)
    })
  })
}
