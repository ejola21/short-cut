import { back } from '../../_kit/ease.mjs'
import { art, drawing, fade, scene, svg } from '../../_kit/reel-text.mjs'

export function create(root, ctx) {
  const flare = art(root, ctx, { width: 630, height: 240, y: 0.22, side: 'above' })
  const rays = drawing(flare.stage)
  const glyphs = Array.from({ length: 9 }, (_, i) => {
    const angle = Math.PI * (0.95 + i * 1.10 / 8)
    const x = 50 + 43 * Math.cos(angle)
    const y = 53 + 40 * Math.sin(angle)
    return svg(rays, 'path', { d: `M ${x - 1.7} ${y} H ${x + 1.7} M ${x} ${y - 5} V ${y + 5}`,
      stroke: '#FFDC5A', 'stroke-width': 1.2, 'stroke-linecap': 'round' })
  })
  const label = flare.text(ctx.params.text, { x: 0.11, width: 0.78, y: 0.20, height: 0.60, size: (ctx.params.size ?? 0.075) * 1080,
    color: ctx.params.color })
  return scene((t) => {
    const progress = back(t / 0.3)
    glyphs.forEach((ray, i) => { ray.style.opacity = String(0.53 + 0.47 * Math.sin(t * 6 + i) ** 2) })
    rays.style.transform = `scale(${progress})`
    label.style.transform = `scale(${0.6 + 0.4 * progress})`
    flare.stage.style.opacity = String(fade(ctx, t, 0.1))
  })
}
