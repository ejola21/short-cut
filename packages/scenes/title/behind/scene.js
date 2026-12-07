import { entrance, panel } from '../../_kit/panel.mjs'
import { titleLook, titleText } from '../../_kit/title-look.mjs'
import { back, easeOutCubic } from '../../_kit/ease.mjs'
import { art, clamp, cream, drawnStroke, drawing, scene, serif } from '../../_kit/reel-text.mjs'
import { originalFont } from '../../_kit/user-fonts.mjs'

export function create(root, ctx) {
  const family = originalFont(ctx, 'title.behind', 'text', ctx.params.font === 'serif' ? serif : undefined)
  if (ctx.params.enter || ctx.params.strike || (ctx.params.font && ctx.params.font !== 'jalnan')) {
    const face = ctx.face(0)
    const y = (face?.cy ?? 0.42) - (face?.w ?? 0.18) * 1.05 * ctx.size.width / ctx.size.height
    const title = art(root, ctx, { y, height: 510, center: 0.3 + 0.4 * (face?.cx ?? 0.5) })
    const strike = ctx.params.strike
    const word = title.text(ctx.params.text, { size: strike ? 302 : 440, height: 0.99, weight: 900,
      color: ctx.params.color ?? (strike ? '#FDF6C8' : cream), family })
    const slash = strike ? drawnStroke(drawing(title.stage), 'M 6 54 Q 24 51 44 53 T 72 50 L 94 48', '#EE2222', 2.6) : undefined
    return scene((t) => {
      title.stage.style.opacity = String(clamp((ctx.duration - t) / 0.2))
      if (ctx.params.enter === 'drop') {
        const p = back(t / 0.42)
        word.style.transform = `translateY(${(p - 1) * 215}%) skewX(-9deg)`
      } else {
        word.style.clipPath = `inset(0 ${100 * (1 - easeOutCubic(t / 0.35))}% 0 0)`
      }
      slash?.(easeOutCubic((t - 0.6) / 0.18))
    })
  }
  const title = panel(root, ctx, { y: 0.42, height: 580, width: 0.86, boxed: false, center: 0.5 })
  const text = ctx.params.text ?? '한 문장'
  const line = title.line(titleText(text), { size: 228, height: 532, family })
  line.style.wordBreak = 'keep-all'
  const animate = titleLook(title.element, line, text, ctx)
  return { ready: Promise.resolve(), seek(t) { if (animate) animate(t); else entrance(title.element, t) } }
}
