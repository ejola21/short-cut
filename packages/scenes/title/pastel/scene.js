import { easeOutCubic } from '../../_kit/ease.mjs'
import { art, background, clamp, fade, scene } from '../../_kit/reel-text.mjs'

export function create(root, ctx) {
  const wall = ctx.measureInk || ctx.layer === 'front' ? null : background(root, 'linear-gradient(154deg,#B3ABF7,#EDE6FF)', ctx)
  const title = art(root, ctx, { height: 450, y: 0.24, side: 'above' })
  title.text(ctx.params.text, { size: 380 })
  return scene((t) => {
    if (wall) wall.style.opacity = String(clamp(t / 0.2))
    title.stage.style.transform = `translateY(${(easeOutCubic(t / 0.45) - 1) * 20}%)`
    title.stage.style.opacity = String(fade(ctx, t, 0.15))
  })
}
