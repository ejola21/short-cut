import { box, label, fitLabel, pct, readyImages } from '../../_kit/effect-view.mjs'
import { insetProgress } from '../../_kit/grade-anim.mjs'
import { safeArea } from '../../_kit/safe-area.mjs'

const paths = [
  'M12 21 3 12C-2 5 6 1 12 7c6-6 14-2 9 5Z',
  'M21 11c0 5-4 8-9 8l-5 3 1-4C0 14 2 3 12 3c5 0 9 3 9 8Z',
  'M2 7 22 2 16 22 11 13 2 7M11 13l11-11',
]

function icon(path) {
  const svg = document.createElementNS("http://www.w3.org/2000/svg", 'svg')
  svg.setAttribute('viewBox', '0 0 24 24')
  const stroke = document.createElementNS("http://www.w3.org/2000/svg", 'path')
  stroke.setAttribute('d', path)
  stroke.setAttribute('stroke', 'white')
  stroke.setAttribute('stroke-width', '1.7')
  stroke.setAttribute('stroke-linejoin', 'round')
  stroke.setAttribute('fill', 'none')
  svg.append(stroke)
  return svg
}

export function create(host, ctx) {
  const { width, height } = ctx.size
  const card = box({ color: 'white' })
  const icons = box({ width: '9.4%', textAlign: 'center', font: `700 ${width * 0.018}px Pretendard`,
    textShadow: '0 1px 3px black', filter: 'drop-shadow(0 1px 2px #0009)', display: 'grid', justifyItems: 'center', gap: '.4em' })
  paths.forEach((path, index) => {
    const svg = icon(path)
    svg.style.width = '78%'
    icons.append(svg)
    if (index < 2) icons.append(index === 0 ? '26.9K' : '412')
  })
  const handle = label(ctx.params.text, { width: '56%', color: 'white', textShadow: '0 1px 4px black' })
  host.append(card, icons, handle)
  return { ready: Promise.all([readyImages(host), document.fonts.load('700 32px Pretendard', '26.9K 412'),
    fitLabel(handle, ctx.params.text, width * 0.55, height * 0.065, 'Pretendard', width * 0.032)]), seek(t) {
    const k = insetProgress(t, ctx.duration)
    const scale = 1 - 0.2 * k
    const x = (1 - scale) / 2
    const y = (1 - scale) * 0.42
    Object.assign(card.style, { left: pct(x), top: pct(y), width: pct(scale), height: pct(scale),
      borderRadius: `${width * 0.05 * k}px`, boxShadow: `0 0 0 ${Math.ceil(height * 2)}px rgb(0 0 0 / ${0.45 * k})` })
    Object.assign(icons.style, { top: pct(y + scale * 0.52), right: pct(Math.max(safeArea.right, x + 0.01)),
      opacity: String(k) })
    Object.assign(handle.style, { left: pct(Math.max(safeArea.left, x + 0.03)),
      top: pct(Math.min(1 - safeArea.bottom - handle.offsetHeight / height, y + scale - 0.04)),
      opacity: String(k) })
  } }
}
