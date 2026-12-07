import { panel } from '../../_kit/panel.mjs'
import { back, easeOutCubic } from '../../_kit/ease.mjs'
import { countUp } from '../../_kit/numbers.mjs'
import { readyImages } from '../../_kit/effect-view.mjs'
import { art, clamp, fade, ink, yellow } from '../../_kit/reel-text.mjs'

export function create(root, ctx) {
  if (ctx.params.format === 'original' || typeof ctx.params.to === 'string' || ctx.params.icon || ctx.params.speed) {
    const { to, from = 0, icon, color, speed = icon ? 1.2 : 1.4, label } = ctx.params
    const top = Boolean(icon || ctx.params.position === 'top')
    const title = art(root, ctx, { height: icon ? 164 : 400, y: top ? 0.22 : 0.66, side: top ? 'above' : 'below' })
    const count = title.text(`${icon ? icon + '  ' : ''}${to}`, { x: 0.02, width: 0.96, y: icon ? 0 : 0.03,
      height: icon ? 1 : 0.68, size: (ctx.params.size ?? (icon ? 0.13 : 0.24)) * 1080, color: color ?? (icon ? 'white' : yellow),
      family: icon ? 'Pretendard' : '"Black Han Sans", Pretendard', weight: icon ? 900 : 400 })
    const value = count.firstElementChild
    if (icon) {
      const trailing = [...value.childNodes].findLast((node) => node.nodeType === 3)
      if (trailing) trailing.textContent = '  '
    } else value.replaceChildren()
    const digits = document.createTextNode('')
    value.append(digits)
    const legend = icon || !label ? null : title.text(label, { x: 0.08, width: 0.84, y: 0.7,
      height: 0.25, size: 63, color: ink, shadow: false })
    if (legend) for (const row of legend.children) {
      Object.assign(row.style, { borderRadius: '2em', padding: '0.04em 0.12em', boxShadow: '0 3px 8px #0005', background: 'white' })
    }
    return { ready: readyImages(count), seek(t) {
      digits.textContent = countUp(from, to, easeOutCubic((t - 0.1) / speed))
      title.stage.style.opacity = String(fade(ctx, t, icon ? 0.12 : 0.15))
      value.style.transform = `scale(${0.9 + 0.1 * back(t / 0.3)})`
      if (legend) legend.style.opacity = String(clamp((t - 0.2) / 0.2))
    } }
  }
  const counter = panel(root, ctx, { height: 550 })
  const from = ctx.params.from ?? 0
  const to = ctx.params.to ?? 12
  const widest = String(from).length > String(to).length ? from : to
  const number = counter.line(String(widest), { size: 208, height: 270 })
  counter.line(ctx.params.label ?? '연습 횟수', { body: true, size: 64, height: 150 })
  return {
    ready: Promise.resolve(),
    seek(t) {
      const phase = Math.min(1, t / Math.max(0.01, ctx.duration * 0.65))
      number.textContent = String(Math.round(from + (to - from) * phase))
    },
  }
}
