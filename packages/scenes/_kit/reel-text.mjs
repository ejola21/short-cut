import { appendEmojiText } from './emoji/index.mjs'
import { emphasisRuns, fittedEmphasis, plainEmphasis } from './emphasis.mjs'
import { canvasMeasure, fitText } from './text-fit.mjs'
import { safeArea } from './safe-area.mjs'
import { headBox } from './face-anchor.mjs'

export const ink = '#161618'
export const cream = '#F4E9D8'
export const yellow = '#FFD60A'
export const red = '#EE2222'
export const blue = '#0A84FF'
export const serif = '"Noto Serif KR", serif'
export const hand = '"Nanum Pen", Pretendard'
export const mono = 'Menlo, Consolas, Pretendard, monospace'
export const clamp = (n) => Math.max(0, Math.min(1, n))
export const fade = (ctx, t, enter = 0.12, leave = 0.2) => clamp(t / enter) * clamp((ctx.duration - t) / leave)
export const lines = (value, max = 8) => String(value ?? '').split(/[|\n]/u).map((row) => row.trim()).filter(Boolean).slice(0, max)
export const scene = (seek) => ({ ready: Promise.resolve(), seek })

export function element(parent, style, tag = 'div') {
  const node = document.createElement(tag)
  Object.assign(node.style, style)
  parent.append(node)
  return node
}

export function art(root, ctx, { width = 820, height, center = 0.5, y = 0.68, side, preserveAspect = false } = {}) {
  const box = ctx.layout
  const { width: widthPx, height: heightPx } = ctx.size
  const safeWidth = 1 - safeArea.left - safeArea.right
  const safeHeight = 1 - safeArea.top - safeArea.bottom
  const availableWidth = (box?.width ?? safeWidth) * widthPx
  const availableHeight = (box?.height ?? safeHeight) * heightPx
  const designUnit = widthPx / 1080
  const unit = preserveAspect ? Math.min(designUnit, availableWidth / width, availableHeight / height) : designUnit
  const w = Math.min(width * unit, availableWidth)
  const h = Math.min(height * unit, availableHeight)
  const head = headBox(ctx.face(0))
  if (side === 'above' && head) y = Math.min(y, head.y - h / heightPx / 2 - 0.012)
  if (side === 'below' && head) y = Math.max(y, head.y + head.height + h / heightPx / 2 + 0.012)
  const x = Math.max(safeArea.left, Math.min(1 - safeArea.right - w / widthPx, center - w / widthPx / 2))
  const top = Math.max(safeArea.top, Math.min(1 - safeArea.bottom - h / heightPx, y - h / heightPx / 2))
  const wrapper = element(root, {
    position: 'absolute', overflow: 'hidden', boxSizing: 'border-box',
    left: box ? `${Math.max(0, Math.min(box.width * widthPx - w, (center - box.x) * widthPx - w / 2))}px` : `${x * 100}%`,
    top: box ? `calc(50% - ${h / 2}px)` : `${top * 100}%`,
    width: `${w}px`, height: `${h}px`,
  })
  const stage = element(wrapper, { position: 'absolute', inset: 0, color: 'white' })
  const canvas = document.createElement('canvas').getContext('2d')
  const font = ctx.theme?.fontDisplay ? `"${ctx.theme.fontDisplay}", Pretendard` : 'Pretendard'
  const body = ctx.theme?.fontBody ? `"${ctx.theme.fontBody}", Pretendard` : 'Pretendard'

  return {
    stage, w, h, unit,
    text(value, { x = 0, y = 0, width = 1, height = 1, size = 80, color = 'white', family = font,
      weight = 800, align = 'center', shadow = true, mark = 'var(--sc-accent-on-video)', fitScale = 1, parent = stage } = {}) {
      const node = element(parent, {
        position: 'absolute', left: `${x * 100}%`, top: `${y * 100}%`, width: `${width * 100}%`, height: `${height * 100}%`,
        display: 'flex', flexDirection: 'column', justifyContent: 'center', alignItems: align === 'left' ? 'start' : align === 'right' ? 'end' : 'center',
        color, fontFamily: family, fontWeight: weight, lineHeight: '1.09', textAlign: align,
        textShadow: shadow ? '0 .035em .11em #000b' : 'none', whiteSpace: 'pre', wordBreak: 'keep-all',
      })
      const source = String(value ?? '')
      const measure = canvasMeasure(canvas, family, weight)
      const plain = plainEmphasis(source)
      const fitted = fitText(plain, { width: Math.max(1, w * width * 0.975 / fitScale), height: Math.max(1, h * height * 0.93 / fitScale) },
        measure, { min: 0.1, max: size * unit, lineHeight: 1.09 })
      node.style.fontSize = `${fitted.size}px`
      const runs = emphasisRuns(source).some(({ accent }) => accent) ? fittedEmphasis(source, fitted.lines) : null
      fitted.lines.forEach((line, index) => {
        const row = element(node, { display: 'block', whiteSpace: 'pre' })
        if (!runs) appendEmojiText(row, line)
        else for (const run of runs[index]) {
          const span = element(row, { color: run.accent ? mark : undefined }, 'span')
          appendEmojiText(span, run.text)
        }
      })
      return node
    },
  }
}

export function glyphSpans(row) {
  const parts = [...row.childNodes].flatMap((node) => {
    if (node.nodeName === 'IMG') return [node]
    const color = node.style?.color
    if (node.querySelector?.('img')) return [node]
    return [...node.textContent].map((character) => {
      const glyph = document.createElement('span')
      glyph.textContent = character
      if (color) glyph.style.color = color
      return glyph
    })
  })
  row.replaceChildren(...parts)
  return parts
}

export function background(root, fill, ctx) {
  const node = element(root, { position: 'absolute', inset: 0, background: fill })
  const box = ctx.layout
  if (box) {
    const { host } = root.getRootNode()
    if (host) host.style.overflow = 'visible'
    Object.assign(node.style, { left: `${-100 * box.x / box.width}%`,
      top: `${-100 * box.y / box.height}%`, width: `${100 / box.width}%`, height: `${100 / box.height}%` })
  }
  return node
}

export function svg(parent, tag, attrs) {
  const node = document.createElementNS("http://www.w3.org/2000/svg", tag)
  for (const [key, value] of Object.entries(attrs)) node.setAttribute(key, value)
  parent.append(node)
  return node
}

export function drawing(parent, width = 100, height = 100) {
  return svg(parent, 'svg', { viewBox: `0 0 ${width} ${height}`, preserveAspectRatio: 'none',
    style: 'position:absolute;inset:0;width:100%;height:100%', 'aria-hidden': 'true' })
}

export function drawnStroke(parent, path, color, weight) {
  const stroke = svg(parent, 'path', { d: path, stroke: color, 'stroke-width': weight, fill: 'none',
    'stroke-linecap': 'round', 'stroke-linejoin': 'round', pathLength: 1, 'stroke-dasharray': 1 })
  return (p) => stroke.setAttribute('stroke-dashoffset', String(1 - clamp(p)))
}
