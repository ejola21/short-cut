import { entrance, panel } from '../../_kit/panel.mjs'
import { back, easeOutCubic } from '../../_kit/ease.mjs'
import { art, clamp, drawing, fade, ink, scene, svg, yellow } from '../../_kit/reel-text.mjs'

export function create(root, ctx) {
  if (ctx.params.stagger || ctx.params.showHeading === false) {
    const items = ctx.params.items ?? []
    const list = art(root, ctx, { height: 150 + 104 * items.length })
    const show = ctx.params.showHeading !== false
    if (show) list.text(ctx.params.heading, { y: 0.01, height: 0.21, size: 64 })
    const start = show ? 0.22 : 0.06
    const step = (0.94 - start) / Math.max(1, items.length)
    const gap = ctx.params.stagger ? Math.min(0.45, ctx.duration * 0.6 / Math.max(1, items.length)) : 0
    const ticks = ctx.params.ticks?.split('|').filter((tick) => tick.trim()).map(Number)
    const rows = items.map((item, i) => {
      const y = start + i * step
      const number = list.text(i + 1, { y, x: 0.065, width: 0.12, height: step, size: 57, color: ink, shadow: false })
      const disc = drawing(number)
      Object.assign(disc.style, { width: '1.13em', height: '1.13em', left: 'calc(50% - .565em)', top: 'calc(50% - .565em)' })
      svg(disc, 'circle', { cx: 50, cy: 50, r: 50, fill: yellow })
      number.firstElementChild.style.position = 'relative'
      number.firstElementChild.style.zIndex = '1'
      const text = list.text(item, { y, x: 0.22, width: 0.73, height: step, size: 65, align: 'left' })
      return { number, text }
    })
    return scene((t) => {
      list.stage.style.opacity = String(fade(ctx, t, 0.1))
      rows.forEach(({ number, text }, i) => {
        const elapsed = Number.isFinite(ticks?.[i]) ? t + ctx.start - ticks[i] : t - 0.1 - i * gap
        const x = (easeOutCubic(elapsed / 0.3) - 1) * 65 * list.unit
        const scale = 0.7 + 0.3 * back(elapsed / 0.3)
        number.style.opacity = text.style.opacity = String(clamp(elapsed / 0.12))
        number.style.transform = elapsed < 0.3 ? `translateX(${x}px) scale(${scale})` : 'none'
        text.style.transform = elapsed < 0.3 ? `translateX(${x}px)` : 'none'
      })
    })
  }
  const list = panel(root, ctx, { boxed: true, height: 775 })
  list.line(ctx.params.heading ?? '연습 순서', { accent: true, size: 72, height: 122 })
  const items = ctx.params.items ?? ['듣기', '따라 말하기', '응용하기']
  items.forEach((item, index) => list.line(`${index + 1}.  ${item}`, { body: true, size: 66, height: 104 }))
  return { ready: Promise.resolve(), seek(t) { entrance(list.element, t) } }
}
