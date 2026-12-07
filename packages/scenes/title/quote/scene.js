import { easeOutCubic } from '../../_kit/ease.mjs'
import { art, background, fade, lines, scene, serif, yellow } from '../../_kit/reel-text.mjs'

export function create(root, ctx) {
  const shade = ctx.measureInk ? null : background(root, '#000', ctx)
  const quote = art(root, ctx, { height: 440, y: 0.66 })
  quote.text('“', { y: 0, height: 0.31, size: 188, family: serif, color: ctx.params.color ?? yellow })
  quote.text(lines(ctx.params.text).join('\n'), { y: 0.29, height: 0.49, size: (ctx.params.size ?? 0.075) * 1080, family: serif })
  if (ctx.params.sub) quote.text(`— ${ctx.params.sub}`, { y: 0.80, height: 0.19, size: 38, color: '#DCDCE1' })
  return scene((t) => {
    const opacity = fade(ctx, t, 0.26)
    if (shade) shade.style.opacity = String(opacity * 0.45)
    quote.stage.style.opacity = String(opacity)
    quote.stage.style.transform = `scale(${0.95 + 0.05 * easeOutCubic(t / 0.5)})`
  })
}
