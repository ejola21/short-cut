import { safeArea, captionAnchor } from './safe-area.mjs'
import { canvasMeasure, fitText } from './text-fit.mjs'
import { fittedEmphasis, plainEmphasis } from './emphasis.mjs'

const unit = (ctx) => ctx.size.width / 1080

export function panel(root, ctx, { y = 0.42, height = 420, width = 0.82, boxed = false, center = 0.5 } = {}) {
  const fallbackWidth = center === 0.5 ? Math.min(width, 1 - safeArea.left - safeArea.right) : width
  let scale = unit(ctx)
  let available = ctx.size.width * fallbackWidth - 36 * scale
  const element = document.createElement('div')
  Object.assign(element.style, {
    position: 'absolute', left: `${center * 100}%`, top: `${y * 100}%`, width: `${fallbackWidth * 100}%`,
    height: `${height * scale}px`, transform: 'translate(-50%, -50%)', boxSizing: 'border-box',
    display: 'grid', alignContent: 'center', gap: `${16 * scale}px`, textAlign: 'center',
    fontSize: `${80 * scale}px`, padding: `${18 * scale}px`,
    ...(boxed ? { background: ctx.measureInk ? 'transparent' : 'color-mix(in srgb, var(--sc-surface) calc(var(--sc-surface-opacity) * 100%), transparent)',
      borderRadius: 'var(--sc-radius)', color: 'var(--sc-text)' }
      : { color: 'var(--sc-text-on-video)', textShadow: `0 ${3 * scale}px ${9 * scale}px var(--sc-stroke)`,
        paintOrder: 'stroke fill', webkitTextStroke: `${5 * scale}px var(--sc-stroke)` }),
  })
  root.append(element)
  const canvas = document.createElement('canvas').getContext('2d')
  const tokens = getComputedStyle(element)
  function place() {
    const box = ctx.layout
    if (!box) return
    scale = unit(ctx) * box.scale
    const fraction = Math.min(1, width / 0.82)
    available = Math.max(1, ctx.size.width * box.width * fraction - 36 * scale)
    Object.assign(element.style, {
      left: '50%', top: '50%', width: `${100 * fraction}%`, height: '100%',
      gap: `${16 * scale}px`, fontSize: `${80 * scale}px`, padding: `${18 * scale}px`,
    })
    if (!boxed) {
      element.style.webkitTextStrokeWidth = `${5 * scale}px`
      element.style.textShadow = `0 ${3 * scale}px ${9 * scale}px var(--sc-stroke)`
    }
  }
  place()
  return {
    element,
    line(text, { size = 74, height: lineHeight = 120, body = false, accent = false, textWidth = available, inlineColor, family } = {}) {
      const child = document.createElement('div')
      const varName = body ? '--sc-font-body' : '--sc-font-display'
      const font = family ?? (tokens.getPropertyValue(varName).trim() || 'sans-serif')
      const weight = (body ? ctx.theme?.fontBodyWeight : ctx.theme?.fontDisplayWeight) ?? 700
      const measure = canvasMeasure(canvas, font, weight)
      const bounds = { width: textWidth * 0.97, height: lineHeight * scale }
      const plain = plainEmphasis(text)
      const fitted = fitText(plain, bounds, measure, { min: scale, max: size * scale, lineHeight: 1.13 })
      const color = boxed ? 'var(--sc-accent-on-surface)' : 'var(--sc-accent-on-video)'
      Object.assign(child.style, {
        fontFamily: family ?? `var(${varName})`, fontWeight: String(weight), lineHeight: '1.13', whiteSpace: 'pre-line', wordBreak: 'keep-all',
        fontSize: `${fitted.size}px`, ...(accent ? { color } : {}),
      })
      if (plain === text) child.textContent = fitted.lines.join('\n')
      else for (const [index, runs] of fittedEmphasis(text, fitted.lines).entries()) {
        if (index) child.append('\n')
        for (const run of runs) {
          if (!run.accent) child.append(run.text)
          else {
            const span = document.createElement('span')
            span.textContent = run.text
            span.style.color = inlineColor ?? color
            child.append(span)
          }
        }
      }
      element.append(child)
      return child
    },
    avoidFace(t) {
      if (ctx.layout) { place(); return }
      const margin = (height * scale / 2 + 12 * scale) / ctx.size.height
      const y = captionAnchor(ctx.face(t), margin)
      element.style.visibility = y === undefined ? 'hidden' : 'visible'
      if (y !== undefined) element.style.top = `${y * 100}%`
    },
  }
}

export function fullBackground(root) {
  const background = document.createElement('div')
  Object.assign(background.style, {
    position: 'absolute', inset: '0', background: 'var(--sc-surface)',
    borderTop: 'var(--sc-safe-top) solid color-mix(in srgb, var(--sc-accent) 15%, var(--sc-surface))',
  })
  root.append(background)
}

export function entrance(element, t, duration = 0.42) {
  const progress = Math.max(0, Math.min(1, t / duration))
  const offset = (1 - progress) ** 3 * 12
  element.style.transform = `translate(-50%, calc(-50% + ${offset}%))`
  element.style.opacity = String(Math.min(1, progress * 2))
}

export const bottom = 1 - safeArea.bottom - 0.12
