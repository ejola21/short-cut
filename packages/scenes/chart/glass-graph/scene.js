import { back, easeInOut, easeOutCubic } from '../../_kit/ease.mjs'
import { countUp, drawBar, drawLine, drawRing, numberValue } from '../../_kit/numbers.mjs'
import { art, clamp, drawing, element, fade, lines, mono, scene, svg } from '../../_kit/reel-text.mjs'
import { faceAfterCamera, shoulderCamera } from '../../_kit/side-camera.mjs'
import { safeArea } from '../../_kit/safe-area.mjs'

function glass(node, width, height) {
  const surface = element(node, { position: 'absolute', inset: 0, width: '100%', height: '100%' }, 'canvas')
  node.prepend(surface)
  surface.width = Math.max(2, Math.round(width))
  surface.height = Math.max(2, Math.round(height))
  const ink = surface.getContext('2d')
  const w = surface.width, h = surface.height
  const shade = ink.createLinearGradient(0, 0, w * 0.43, h)
  shade.addColorStop(0, '#FFFFFF73')
  shade.addColorStop(0.37, '#FFFFFF29')
  shade.addColorStop(1, '#0C1F27AA')
  const radius = Math.min(w, h) * 0.14
  ink.beginPath()
  ink.roundRect(1, 1, w - 2, h - 2, radius)
  ink.fillStyle = shade
  ink.fill()
  ink.strokeStyle = '#FFFFFF69'
  ink.stroke()
}

export function create(root, ctx) {
  const { text, from = '0', to, look = 'card', color = '#34D36E', part, donut, kpi, bars, zoom } = ctx.params
  if (part === 'front' && look !== 'bento') return scene(() => {})
  const front = part === 'front'
  const shoulder = look === 'shoulder'
  const bento = look === 'bento'
  const tileHeights = [1, 0.56, 1.3]
  const tileWidth = 0.32
  const surface = shoulder ? { width: 492, height: 492 * 1056 / 1760, inset: '12% 20%', innerWidth: 0.6, innerHeight: 0.76 }
    : { width: 1080 * 0.74, height: 1080 * 0.46, inset: '1.5% 1%', innerWidth: 0.98, innerHeight: 0.97 }
  if (bento && !front) {
    surface.width = 1080 * 0.9
    surface.height = 1080 * ctx.size.height / ctx.size.width * 0.3
  }
  if (front) {
    surface.width = 820 * surface.innerWidth
    surface.height = surface.width * tileWidth * Math.max(...tileHeights)
  }
  const chart = art(root, shoulder ? { ...ctx, layout: undefined } : ctx, { width: surface.width / surface.innerWidth, height: surface.height / surface.innerHeight,
    y: shoulder || bento && !front ? 0.255 : 0.66, side: (shoulder || bento) && !front ? 'above' : 'below', preserveAspect: true })
  const wrap = element(chart.stage, { position: 'absolute', inset: surface.inset, color: 'white' })
  const units = lines(text, 2), targets = lines(to, 2)
  const number = chart.text((targets[0] ?? '') + ' ', { x: 0.52, width: 0.38, y: 0.042, height: 0.26, size: 102,
    parent: wrap, align: 'right' })
  const label = chart.text(units[0], { x: 0.06, width: 0.44, y: 0.07, height: 0.2, size: 33, family: mono,
    parent: wrap, align: 'left' })
  if (front) {
    number.remove()
    label.remove()
    const tiles = tileHeights.map((aspect, i) => {
      const width = chart.w * surface.innerWidth * tileWidth
      const height = width * aspect
      const tile = element(wrap, { position: 'absolute', top: `calc(50% - ${height / 2}px)`, height: `${height}px`,
        left: `${i * 34}%`, width: `${tileWidth * 100}%` })
      glass(tile, width, height)
      return tile
    })
    const [percent, ringLabel] = String(donut ?? '').split('::')
    const [metric, metricLabel] = String(kpi ?? '').split('::')
    const [barsInput, barsLabel] = String(bars ?? '').split('::')
    const pct = chart.text(percent, { parent: tiles[0], width: 0.32, y: 0.15, height: 0.51, size: 34 })
    const value = chart.text(metric, { parent: tiles[1], width: tileWidth, y: 0.18, height: 0.54, size: 44 })
    pct.style.width = value.style.width = '100%'
    const tileLabels = [ringLabel, metricLabel, barsLabel]
    tileLabels.forEach((text, i) => {
      const label = chart.text(text, { parent: tiles[i], width: 0.29, y: i === 2 ? 0.02 : 0.77, height: 0.18,
        size: 22, color: '#FFFFFFCA' })
      label.style.width = '92%'
      label.style.left = '4%'
    })
    const ring = drawRing(drawing(tiles[0]), { x: 50, y: 42, radius: 30, color: '#FFB7A5' })
    const values = lines(barsInput, 5).map(numberValue)
    const mini = drawing(tiles[2])
    const indicators = values.map((v, i) => drawBar(mini, { x: 16 + i * 70 / values.length, y: 82,
      width: 0, height: 65 * Math.max(0, v) / Math.max(1, ...values), thickness: 50 / values.length, color }))
    return scene((t) => {
      const p = easeOutCubic((t - 0.35) / 0.8)
      ring(numberValue(percent) / 100 * p)
      pct.firstElementChild.textContent = countUp(0, percent, p)
      value.firstElementChild.textContent = countUp(0, metric, easeOutCubic((t - 0.45) / 0.8))
      indicators.forEach((indicator, i) => indicator(easeOutCubic((t - 0.4 - 0.08 * i) / 0.5)))
      tiles.forEach((tile, i) => {
        const phase = back((t - 0.15 - 0.12 * i) / 0.4)
        tile.style.transform = `scale(${0.7 + 0.3 * phase})`
        tile.style.opacity = String(clamp(phase * 2))
      })
      wrap.style.opacity = String(fade(ctx, t))
    })
  }

  glass(wrap, chart.w * surface.innerWidth, chart.h * surface.innerHeight)
  const canvas = drawing(wrap, 100, 100)
  const points = Array.from({ length: 61 }, (_, i) => {
    const u = i / 60
    return [7 + 86 * u, 93 - 56 * u ** 1.5 + Math.sin(u * 13) * 1.8 * (1 - u)]
  })
  for (const y of [45, 61, 77]) svg(canvas, 'line', { x1: 7, x2: 93, y1: y, y2: y, stroke: '#FFFFFF31',
    'stroke-width': 1, 'vector-effect': 'non-scaling-stroke' })
  const plot = drawLine(canvas, points, { color, floor: 93, glow: true })
  const second = shoulder ? drawing(wrap) : null
  const smallBars = second ? [32, 47, 36, 54, 65].map((height, i) => drawBar(second,
    { x: 8 + 17 * i, y: 92, width: 0, height, thickness: 13, color })) : []
  const labels = shoulder ? [label, chart.text(units[1] ?? units[0], { x: 0.06, width: 0.44, y: 0.07,
    height: 0.2, size: 33, family: mono, parent: wrap, align: 'left' })] : [label]
  const numbers = shoulder ? [number, chart.text(targets[1] ?? targets[0] ?? '0', {
    x: 0.52, width: 0.38, y: 0.042, height: 0.26, size: 102, parent: wrap, align: 'right',
  })] : [number]
  if (shoulder) wrap.style.overflow = 'hidden'
  return scene((t) => {
    const progress = t / ctx.duration
    const index = shoulder && progress >= 0.84 ? 1 : 0
    const p = shoulder ? clamp((progress - (index ? 0.86 : 0.45)) / (index ? 0.14 : 0.17))
      : easeInOut((t - 0.25) / Math.max(0.3, ctx.duration * 0.72))
    const q = easeOutCubic(t / 0.4)
    const target = targets[index] ?? targets[0] ?? '0'
    if (!shoulder || countUp(from, target, 0) !== target) {
      numbers[index].firstElementChild.textContent = countUp(from, target, p)
    }
    plot(p)
    labels.forEach((node, i) => { node.style.visibility = i === index ? 'visible' : 'hidden' })
    if (second) {
      numbers.forEach((node, i) => { node.style.visibility = i === index ? 'visible' : 'hidden' })
      canvas.style.visibility = index ? 'hidden' : 'visible'
      second.style.visibility = index ? 'visible' : 'hidden'
      smallBars.forEach((bar) => bar(p))
    }
    wrap.style.transform = q < 1 ? `translateY(${(1 - q) * 17}%) scale(${0.88 + 0.12 * q})` : 'none'
    if (shoulder) {
      const face = ctx.face(t)
      const framed = faceAfterCamera(face, shoulderCamera(face, Math.min(1, progress), zoom))
      const margin = index ? safeArea.right : safeArea.left
      const room = Math.max(0, (index ? 1 - framed.cx : framed.cx) - framed.w * .72 - margin - .02)
      const cardWidth = chart.w * surface.innerWidth / ctx.size.width
      const scale = Math.min(1, room / cardWidth)
      const x = index ? 1 - margin - room / 2 : margin + room / 2
      const holder = chart.stage.parentElement
      holder.style.left = `calc(${x * 100}% - ${chart.w / 2}px)`
      holder.style.top = `calc(25.5% - ${chart.h / 2}px)`
      holder.style.transform = `scale(${scale})`
    }
    const visibility = !shoulder ? 1 : index ? clamp((progress - 0.84) / 0.065)
      : clamp((progress - 0.42) / 0.065) * (1 - clamp((progress - 0.66) / 0.055))
    wrap.style.opacity = String(fade(ctx, t) * visibility)
  })
}
