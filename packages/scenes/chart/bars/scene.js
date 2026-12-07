import { easeOutCubic } from '../../_kit/ease.mjs'
import { countUp, drawBar, numberValue } from '../../_kit/numbers.mjs'
import { art, blue, drawing, fade, ink, lines, scene } from '../../_kit/reel-text.mjs'

export function create(root, ctx) {
  const vs = ctx.params.look === 'vs'
  const rows = lines(ctx.params.text, vs ? 2 : 6).map((row) => {
    const [name, value = '0'] = row.split('::')
    return { name, value, amount: Math.max(0, numberValue(value)) }
  })
  const maximum = Math.max(1, ...rows.map(({ amount }) => amount))
  const chart = art(root, ctx, { height: vs ? 530 : 80 + rows.length * 100 })
  Object.assign(chart.stage.style, { background: '#FFFFFFF2', borderRadius: '5%' })
  const svg = drawing(chart.stage)
  const tune = rows.map(({ name, amount, value }, i) => {
    if (vs) {
      const x = 0.09 + i * 0.53
      const height = 58 * amount / maximum
      const progress = drawBar(svg, { x: (x + 0.065) * 100, y: 80, height, width: 0, thickness: 26,
        color: i ? ctx.params.color ?? '#22C55E' : '#CDCDD4' })
      const score = chart.text(value, { x, y: 0, width: 0.38, height: 0.13, size: 51, color: ink, shadow: false })
      chart.text(name, { x, y: 0.83, width: 0.38, height: 0.15, size: 53, color: ink, shadow: false })
      return (p) => {
        progress(p)
        score.style.top = `${Math.max(2, 66 - height * p)}%`
        score.firstElementChild.textContent = countUp(0, value, p)
      }
    }
    const step = 0.89 / Math.max(1, rows.length)
    const y = 0.055 + i * step
    const score = chart.text(value, { x: 0.68, y, width: 0.26, height: step * 0.58, size: 57,
      color: ink, align: 'right', shadow: false })
    chart.text(name, { x: 0.06, y, width: 0.58, height: step * 0.58, size: 44, color: ink, align: 'left', shadow: false })
    const progress = drawBar(svg, { x: 6, y: (y + step * 0.62) * 100, width: 88 * amount / maximum, height: 0,
      thickness: step * 26, color: ctx.params.color ?? blue })
    return (p) => {
      progress(p)
      score.firstElementChild.textContent = countUp(0, value, p)
    }
  })
  if (vs) chart.text('VS', { x: 0.42, width: 0.16, y: 0.43, height: 0.19, size: 56, color: ink, shadow: false })
  return scene((t) => {
    chart.stage.style.opacity = String(fade(ctx, t, 0.1))
    tune.forEach((animate, i) => animate(easeOutCubic((t - 0.15 - (vs ? 0 : 0.12 * i)) / (vs ? 0.8 : 0.9))))
  })
}
