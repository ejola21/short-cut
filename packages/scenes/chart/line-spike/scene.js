import { back, easeInOut } from '../../_kit/ease.mjs'
import { countUp, drawLine } from '../../_kit/numbers.mjs'
import { art, drawing, fade, ink, red, scene, svg } from '../../_kit/reel-text.mjs'

export function create(root, ctx) {
  const chart = art(root, ctx, { height: 475 })
  const { text, to = '197K', sub, color = red } = ctx.params
  Object.assign(chart.stage.style, { background: '#FFFFFFF2', borderRadius: '5%' })
  const graph = drawing(chart.stage)
  for (const y of [42, 56, 70, 84]) svg(graph, 'line', { x1: 7, x2: 94, y1: y, y2: y, stroke: '#E2E2E7', 'stroke-width': 0.35 })
  const points = Array.from({ length: 61 }, (_, i) => {
    const u = i / 60
    return [7 + 86 * u, 84 - 6 * u + (ctx.random(i) - 0.5) * 4 - 70 * Math.max(0, (u - 0.72) / 0.28) ** 2.2]
  })
  const plot = drawLine(graph, points, { color, floor: 88 })
  chart.text(text, { x: 0.06, width: 0.46, y: 0.035, height: 0.13, size: 38, align: 'left', shadow: false, color: '#73737A' })
  const total = chart.text(to, { x: 0.06, width: 0.46, y: 0.16, height: 0.2, size: 71, align: 'left', shadow: false, color: ink })
  const flag = chart.text(`🚀 ${sub ?? ''}`, { x: 0.69, width: 0.25, y: 0.075, height: 0.14, size: 36, shadow: false })
  Object.assign(flag.style, { background: color, borderRadius: '1em' })
  return scene((t) => {
    const p = easeInOut((t - 0.2) / 1.3)
    plot(p)
    total.firstElementChild.textContent = countUp(0, to, p)
    flag.style.visibility = p > 0.9 ? 'visible' : 'hidden'
    flag.style.transform = `scale(${back((p - 0.9) / 0.1)})`
    chart.stage.style.opacity = String(fade(ctx, t, 0.1))
  })
}
