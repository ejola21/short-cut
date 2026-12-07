import { entrance, panel } from '../../_kit/panel.mjs'
import { titleLook, titleText } from '../../_kit/title-look.mjs'
import { back, easeOutCubic } from '../../_kit/ease.mjs'
import { art, clamp, fade, ink, scene } from '../../_kit/reel-text.mjs'
import { originalFont } from '../../_kit/user-fonts.mjs'

export function create(root, ctx) {
  if (ctx.params.lines || ctx.params.size === 'max') {
    const biggest = ctx.params.size === 'max'
    const title = art(root, ctx, { y: biggest ? 0.65 : 0.232, height: 350, side: biggest ? 'below' : 'above' })
    const rows = ctx.params.lines ?? [ctx.params.text]
    const step = 0.91 / Math.max(1, rows.length)
    const words = rows.map((row, i) => {
      const boxed = ctx.params.boxLine === i + 1
      const line = title.text(row, { x: 0.03, width: 0.94, y: 0.038 + i * step, height: step,
        size: biggest ? 410 : 101, color: boxed ? ink : 'white', shadow: !boxed,
        family: originalFont(ctx, 'title.hook', ctx.params.lines ? 'lines' : 'text') })
      if (boxed) for (const child of line.children) Object.assign(child.style, { background: 'white', padding: '0 0.1em' })
      return line
    })
    return scene((t) => {
      title.stage.style.opacity = String(fade(ctx, t, 0.08))
      words.forEach((word, i) => {
        const progress = biggest ? back(t / 0.3) : easeOutCubic((t - 0.1 - i * 0.12) / 0.18)
        word.style.transform = `scale(${biggest ? 0.5 + 0.5 * progress : 0.92 + 0.08 * progress})`
        word.style.opacity = String(clamp(progress * 1.5))
      })
    })
  }
  const title = panel(root, ctx, { y: 0.24, height: 350, width: 0.83, boxed: false })
  const text = ctx.params.text ?? '한 문장부터 시작해요'
  const line = title.line(titleText(text), { size: 116, height: 302 })
  const animate = titleLook(title.element, line, text, ctx)
  return { ready: Promise.resolve(), seek(t) { if (animate) animate(t); else entrance(title.element, t) } }
}
