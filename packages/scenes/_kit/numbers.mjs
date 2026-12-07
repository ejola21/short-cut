import { svg, clamp } from './reel-text.mjs'

const formats = Array.from({ length: 9 }, (_, digits) =>
  new Intl.NumberFormat('ko-KR', { minimumFractionDigits: digits, maximumFractionDigits: digits }))
const formatted = /^([+-]?(?:\d{1,3}(?:,\d{3})+|\d+)(?:\.\d{1,8})?)([KMB%]?)$/iu
const number = (value) => Number(value?.[1].replaceAll(',', '') ?? 0)
const scale = (value) => ({ K: 1e3, M: 1e6, B: 1e9 }[value?.[2]?.toUpperCase()] ?? 1)

export function numberValue(value) {
  const match = formatted.exec(String(value).trim())
  return number(match) * scale(match)
}

export function countUp(from, to, progress) {
  const match = formatted.exec(String(to).trim())
  if (!match) return String(to)
  const initial = formatted.exec(String(from).trim())
  const start = number(initial) * scale(initial) / scale(match)
  const p = Math.max(0, Math.min(1, progress))
  const value = start + (number(match) - start) * p
  const decimals = match[1].split('.')[1]?.length ?? 0
  return formats[decimals].format(Number(value.toFixed(decimals))) + match[2]
}

export function drawBar(parent, { x, y, width, height, thickness, color }) {
  const vertical = width === 0 && height > 0
  const bar = svg(parent, 'rect', { x, y, fill: color, 'shape-rendering': 'crispEdges' })
  return (progress) => {
    const p = clamp(progress)
    bar.setAttribute('y', vertical ? y - height * p : y)
    bar.setAttribute('width', vertical ? thickness : width * p)
    bar.setAttribute('height', vertical ? height * p : thickness)
  }
}

export function drawLine(parent, points, { color, floor, glow = false }) {
  const area = svg(parent, 'polygon', { fill: color, opacity: 0.22 })
  const stroke = svg(parent, 'polyline', { fill: 'none', stroke: color, 'stroke-width': 2.1,
    'stroke-linecap': 'round', 'stroke-linejoin': 'round', 'vector-effect': 'non-scaling-stroke',
    ...(glow && { style: `filter:drop-shadow(0 0 5px ${color})` }) })
  const point = svg(parent, 'circle', { r: 1.3, fill: 'white', stroke: color, 'stroke-width': 0.45 })
  return (progress) => {
    const position = clamp(progress) * (points.length - 1)
    const i = Math.floor(position)
    const start = points[i]
    const end = points[i + 1] ?? start
    const [x, y] = start.map((value, axis) => value + (end[axis] - value) * (position - i))
    const path = [...points.slice(0, i + 1), [x, y]].map((entry) => entry.join(',')).join(' ')
    stroke.setAttribute('points', path)
    area.setAttribute('points', `${path} ${x},${floor} ${points[0][0]},${floor}`)
    point.setAttribute('cx', x)
    point.setAttribute('cy', y)
    point.style.visibility = position > 0 ? 'visible' : 'hidden'
  }
}

export function drawRing(parent, { x, y, radius, color }) {
  const attrs = { cx: x, cy: y, r: radius, fill: 'none', 'stroke-width': 7 }
  svg(parent, 'circle', { ...attrs, stroke: '#FFFFFF45' })
  const ring = svg(parent, 'circle', { ...attrs, stroke: color, pathLength: 1, 'stroke-dasharray': 1,
    'stroke-linecap': 'round', transform: `rotate(-90 ${x} ${y})` })
  return (progress) => {
    const p = clamp(progress)
    ring.setAttribute('stroke-dashoffset', 1 - p)
    ring.style.visibility = p > 0 ? 'visible' : 'hidden'
  }
}
