import { entrance, panel } from '../../_kit/panel.mjs'
import { titleLook, titleText } from '../../_kit/title-look.mjs'
import { back } from '../../_kit/ease.mjs'
import { art, blue, clamp, fade, hand, ink, lines, scene } from '../../_kit/reel-text.mjs'
import { originalFont } from '../../_kit/user-fonts.mjs'

export function create(root, ctx) {
  if (ctx.params.look === 'pill-title') {
    const title = art(root, ctx, { y: 0.22, height: 420, side: 'above' })
    const badge = title.text(ctx.params.sub, { x: 0.15, y: 0.065, width: 0.7, height: 0.18, size: 54,
      shadow: false, family: originalFont(ctx, 'title.pill', 'sub') })
    if (ctx.params.sub) Object.assign(badge.firstElementChild.style, { background: blue, borderRadius: '2em', padding: '0 0.18em' })
    const rows = lines(ctx.params.text, 5)
    const step = 0.7 / Math.max(1, rows.length)
    const words = rows.map((row, i) => title.text(row, { x: 0.05, y: 0.25 + i * step, width: 0.9, height: step,
      size: 145, mark: '#FF9624', family: originalFont(ctx, 'title.pill', 'text') }))
    return scene((t) => {
      title.stage.style.opacity = String(fade(ctx, t, 0.1))
      badge.style.transform = `scale(${0.5 + 0.5 * back(t / 0.3)})`
      words.forEach((word, i) => {
        const elapsed = t - 0.12 - i * 0.1
        word.style.transform = `skewX(-10deg) scale(${0.6 + 0.4 * back(elapsed / 0.3)})`
        word.style.opacity = String(clamp(elapsed / 0.1))
      })
    })
  }
  if (ctx.params.look === 'tape' || ctx.params.look === 'sticker') {
    const tape = ctx.params.look === 'tape'
    const title = art(root, ctx, { y: 0.66, height: 190, side: 'below' })
    const label = title.text(ctx.params.text, { x: 0.07, y: 0.09, width: 0.86, height: 0.82,
      size: tape ? 93 : 138, color: ink, family: originalFont(ctx, 'title.pill', 'text', tape ? hand : undefined),
      weight: tape ? 400 : 900, shadow: false })
    for (const row of label.children) Object.assign(row.style, tape ? {
      background: '#FFE14D', boxShadow: '0.09em 0.09em #111', padding: '0 0.11em',
    } : { paintOrder: 'stroke fill', webkitTextStroke: '0.15em white', filter: 'drop-shadow(0 5px 3px #0008)' })
    return scene((t) => {
      const elapsed = t - (tape ? 0.05 : 0)
      const p = back(elapsed / (tape ? 0.25 : 0.3))
      label.style.opacity = String(fade(ctx, t, 0.1) * clamp(elapsed / 0.08))
      label.style.transform = `rotate(${tape ? -5 : 6 - 10 * (1 - p)}deg) scale(${tape ? 0.85 + 0.15 * p : 0.5 + 0.5 * p})`
    })
  }
  const title = panel(root, ctx, { y: 0.16, height: 150, width: 0.62, boxed: true })
  const text = ctx.params.text ?? '오늘의 영어'
  const line = title.line(titleText(text), { size: 58, height: 102 })
  const animate = titleLook(title.element, line, text, ctx, { boxed: true })
  return {
    ready: Promise.resolve(),
    seek(t) {
      if (animate) animate(t)
      else entrance(title.element, t, Math.min(0.42, ctx.duration / 2))
      const fade = Math.min(0.2, ctx.duration / 2)
      const opacity = Math.min(Number(title.element.style.opacity), Math.max(0, (ctx.duration - t) / fade))
      title.element.style.opacity = String(opacity)
    },
  }
}
