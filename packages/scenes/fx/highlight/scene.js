import { panel } from '../../_kit/panel.mjs'
import { easeInOut } from '../../_kit/ease.mjs'
import { art, clamp, drawnStroke, drawing, fade, lines, scene, yellow } from '../../_kit/reel-text.mjs'

export function create(root, ctx) {
  const source = ctx.params.text ?? '한 문장만 기억해요.'
  if (ctx.params.look || /\{[^{}]+\}/u.test(source)) {
    const marker = ctx.params.look !== 'hand-underline'
    const { color = yellow, reveal } = ctx.params
    const effect = art(root, ctx, { height: 385 })
    const text = effect.text(lines(source).join('\n'), { x: 0.04, width: 0.92, y: 0.04, height: 0.83, size: 91,
      mark: marker ? 'white' : undefined })
    const marked = marker ? [...text.querySelectorAll('span')].filter((run) => run.style.color) : []
    const canvas = drawing(effect.stage)
    const stroke = marker ? null : drawnStroke(canvas, 'M 0 79 Q 25 71 57 76 T 100 74', color, 2.2)
    return scene((t) => {
      const p = easeInOut((t - (reveal ?? 0.3)) / 0.45)
      effect.stage.style.opacity = String(fade(ctx, t))
      if (stroke) {
        const widths = [...text.children].map((row) => row.offsetWidth)
        const ratio = Math.min(0.92, (Math.max(0, ...widths) + 16 * effect.unit) / effect.w)
        canvas.style.left = `${(1 - ratio) * 50}%`
        canvas.style.width = `${ratio * 100}%`
        stroke(p)
      }
      marked.forEach((run, i) => {
        const step = clamp(p * marked.length - i)
        run.style.visibility = reveal !== undefined && t < reveal ? 'hidden' : 'visible'
        run.style.background = `linear-gradient(90deg,${color} ${step * 100}%,transparent ${step * 100}%)`
        run.style.color = step > 0.65 ? '#161618' : 'white'
      })
    })
  }
  const emphasis = panel(root, ctx, { y: 0.34, height: 385 })
  const line = emphasis.line(ctx.params.text ?? '한 문장만 기억해요.', { height: 290 })
  line.style.background = 'linear-gradient(var(--sc-accent), var(--sc-accent)) no-repeat left bottom / 0 0.15em'
  return {
    ready: Promise.resolve(),
    seek(t) { line.style.backgroundSize = `${Math.min(1, t / 0.48) * 100}% 0.15em` },
  }
}
