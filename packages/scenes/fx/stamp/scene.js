import { art, clamp, fade, scene } from '../../_kit/reel-text.mjs'
import { originalFont } from '../../_kit/user-fonts.mjs'

export function create(root, ctx) {
  const stamp = art(root, ctx, { height: 245, y: 0.65, side: 'below' })
  const color = ctx.params.color ?? '#D62828'
  const word = stamp.text(String(ctx.params.text ?? '').toUpperCase(), { x: 0.13, y: 0.2, width: 0.74, height: 0.6,
    size: 152, color, shadow: false, family: originalFont(ctx, 'fx.stamp', 'text') })
  Object.assign(word.style, { border: `${stamp.unit * 7}px solid ${color}`, borderRadius: `${stamp.unit * 18}px`,
    boxSizing: 'border-box' })
  return scene((t) => {
    const progress = clamp(t / 0.16)
    word.style.transform = `rotate(${-(ctx.params.angle ?? 12)}deg) scale(${2.3 - 1.3 * progress ** 2})`
    word.style.opacity = String(fade(ctx, t, 0.16))
  })
}
