import { canvasMeasure, fitText } from './text-fit.mjs'
import { emphasisRuns } from './emphasis.mjs'

export const cardContent = { x: 78, y: 86, width: 924, height: 1178 }
const iconPaths = {
  quote: 'M4 17c0-6 3-10 8-13l2 3c-3 2-4 4-5 6h5v8H4zm17 0c0-6 3-10 8-13l2 3c-3 2-4 4-5 6h5v8H21z',
  check: 'M5 13l7 7 15-16',
  cross: 'M7 6l17 16M24 6L7 22',
  arrow: 'M4 14h25m-10-9 10 9-10 9',
}

function position(node, { x, y, width, height }) {
  Object.assign(node.style, { position: 'absolute', left: `${x}px`, top: `${y}px`,
    width: `${width}px`, height: `${height}px` })
}

function normalizedText(text) {
  let plain = ''
  const accents = []
  for (const run of emphasisRuns(text)) {
    for (const char of run.text) {
      const value = /\s/u.test(char) ? ' ' : char
      if (value === ' ' && (!plain || plain.endsWith(' '))) continue
      plain += value
      for (let n = 0; n < value.length; n++) accents.push(run.accent)
    }
  }
  return { plain: plain.trimEnd(), accents }
}

export function createCard(root, draw) {
  const canvas = document.createElement('main')
  Object.assign(canvas.style, {
    position: 'absolute', inset: '0', overflow: 'hidden', background: 'var(--sc-surface)', color: 'var(--sc-text)',
  })
  root.append(canvas)
  const scratch = document.createElement('canvas').getContext('2d')
  const warnings = []
  const tokens = getComputedStyle(canvas)

  function block(x, y, width, height, style = {}) {
    const element = document.createElement('div')
    position(element, { x, y, width, height })
    Object.assign(element.style, style)
    canvas.append(element)
    return element
  }

  function text(value, x, y, width, height, { max = 64, min = 32, display = false, accent = false, align = 'left',
    weight, color, opacity = 1, strike } = {}) {
    const { plain, accents } = normalizedText(value)
    const variable = display ? '--sc-font-display' : '--sc-font-body'
    const family = tokens.getPropertyValue(variable).trim()
    weight ??= Number(tokens.getPropertyValue(`${variable}-weight`)) || 700
    const measure = canvasMeasure(scratch, family, weight)
    // Reserve room for the first and last line's font extents beyond the line box.
    const bounds = { width: width - Math.max(6, width * .025), height: height - Math.max(8, max * .2) }
    const options = { min, max, lineHeight: 1.18 }
    let fitted = fitText(plain, bounds, measure, options)
    if (!fitted.fits) {
      warnings.push('긴 글자가 상자에 맞도록 최소 크기보다 작게 줄였어요.')
      fitted = fitText(plain, bounds, measure, { ...options, min: 1 })
    }
    const element = block(x, y, width, height, {
      display: 'flex', flexDirection: 'column', justifyContent: 'center', textAlign: align, fontWeight: String(weight),
      fontFamily: `var(${variable})`, fontSize: `${fitted.size}px`, lineHeight: '1.18', whiteSpace: 'pre',
      overflow: 'hidden', color: color ?? (accent ? 'var(--sc-accent-on-surface)' : 'var(--sc-text)'),
    })
    element.dataset.cardText = 'true'
    let offset = 0
    for (const line of fitted.lines) {
      const row = document.createElement('div')
      const start = plain.indexOf(line, offset)
      for (let i = 0; i < line.length;) {
        const highlight = accents[start + i]
        let end = i + 1
        while (end < line.length && accents[start + end] === highlight) end++
        const part = document.createElement('span')
        if (highlight) part.style.color = color ? 'var(--sc-accent-on-video)' : 'var(--sc-accent-on-surface)'
        if (opacity !== 1) part.style.opacity = String(opacity)
        if (strike) {
          part.style.textDecoration = 'line-through'
          part.style.textDecorationColor = strike
        }
        part.textContent = line.slice(i, end)
        row.append(part)
        i = end
      }
      offset = start + line.length
      element.append(row)
    }
  }

  const rule = (x, y, width) => block(x, y, width, 3, { background: 'var(--sc-accent)' })
  const panel = (x, y, width, height, style) => block(x, y, width, height, {
    borderRadius: 'calc(var(--sc-radius) * 2)', fontSize: '54px',
    background: 'color-mix(in srgb, var(--sc-accent) 6%, var(--sc-surface))', ...style,
  })
  function icon(name, x, y, width = 44) {
    const element = block(x, y, width, width, { color: 'var(--sc-accent)' })
    element.innerHTML = `<svg aria-hidden="true" width="100%" height="100%" viewBox="0 0 36 32">
      <path d="${iconPaths[name]}" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/>
    </svg>`
  }
  function header(label) {
    text(label, cardContent.x, cardContent.y, cardContent.width, 85, { min: 20, max: 33, accent: true })
    rule(cardContent.x, 179, cardContent.width)
  }
  return {
    ready: Promise.resolve(),
    warnings,
    seek() {
      warnings.length = 0
      canvas.replaceChildren()
      draw({ text, panel, rule, icon, header, block })
    },
  }
}
