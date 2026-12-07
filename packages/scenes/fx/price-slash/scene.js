import { back, easeOutCubic } from '../../_kit/ease.mjs'
import { art, clamp, drawnStroke, drawing, fade, red, scene, yellow } from '../../_kit/reel-text.mjs'

export function create(root, ctx) {
  const price = art(root, ctx, { height: 370 })
  const old = price.text(ctx.params.text, { x: 0.04, width: 0.92, y: 0.04, height: 0.43, size: 112, color: '#ECECEF' })
  const replacement = price.text(ctx.params.to, { x: 0.055, width: 0.89, y: 0.5, height: 0.48, size: 162, color: ctx.params.color ?? yellow })
  const slash = drawing(old)
  const stroke = drawnStroke(slash, 'M 4 58 Q 46 52 96 41', red, 6)
  return scene((t) => {
    price.stage.style.opacity = String(fade(ctx, t))
    const width = Math.min(100, 100 * (old.firstElementChild?.offsetWidth ?? price.w) / (price.w * 0.92) + 5)
    slash.style.width = `${width}%`
    slash.style.left = `${(100 - width) / 2}%`
    stroke(easeOutCubic((t - 0.35) / 0.3))
    replacement.style.opacity = String(clamp((t - 0.7) / 0.1))
    replacement.style.transform = `rotate(-6deg) scale(${0.56 + 0.44 * back((t - 0.7) / 0.3)})`
  })
}
