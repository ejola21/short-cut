import { captionEmphasis, captionInk, makeChunks } from './captions.mjs'
import { captionAnchor, safeArea } from './safe-area.mjs'
import { canvasMeasure, fitText } from './text-fit.mjs'
import { textOnColor } from './theme.mjs'

const clamp = (x) => Math.max(0, Math.min(1, x))

export function captionAppearance(element, ctx) {
  const { theme, measureInk } = ctx
  const boxed = theme.captionStyle === 'box'
  Object.assign(element.style, {
    color: boxed ? 'var(--sc-text)' : 'var(--sc-text-on-video)',
    background: 'transparent',
    textShadow: boxed ? 'none' : '0 .055em .16em var(--sc-stroke), 0 .035em .035em var(--sc-stroke)',
    webkitTextStroke: boxed ? '0' : `${theme.captionStyle === 'outline' ? 0.1 : 0.035}em var(--sc-stroke)`,
    paintOrder: 'stroke fill',
  })
  if (boxed && !measureInk) {
    element.style.background = 'color-mix(in srgb, var(--sc-surface) calc(var(--sc-surface-opacity) * 100%), transparent)'
  }
}

export function themedCaption(root, ctx) {
  const { theme, params } = ctx
  const chunks = makeChunks(ctx.transcript?.words ?? [], params.wordsPerChunk ?? 3)
  const emphasized = captionEmphasis(params)
  const caption = document.createElement('div')
  const words = document.createElement('span')
  const plate = document.createElement('span')
  const boxed = theme.captionStyle === 'box'
  const reveal = theme.captionReveal === 'words'
  const baseSize = ctx.size.width * (params.size ?? 0.066)
  const explicitAccent = params.emphasisColor
  const mark = explicitAccent ?? theme.accent
  const canvas = document.createElement('canvas').getContext('2d')
  const bodyWidth = canvasMeasure(canvas, `"${theme.fontBody}", "Pretendard", sans-serif`, theme.fontBodyWeight)
  const accentWidth = canvasMeasure(canvas, `"${theme.fontEmphasis}", "Pretendard", sans-serif`, theme.fontEmphasisWeight)
  const maxEmphasis = theme.captionScale ?? 1
  root.append(caption)
  caption.append(plate, words)
  Object.assign(caption.style, {
    position: 'absolute', left: '50%', top: '50%', transform: 'translate(-50%, -50%)', width: 'max-content',
    borderRadius: 'var(--sc-radius)', boxSizing: 'border-box', padding: '.16em .36em', textAlign: 'center',
    fontFamily: 'var(--sc-font-body)', fontWeight: 'var(--sc-font-body-weight)', fontSynthesis: 'none',
    lineHeight: '1.23', whiteSpace: 'pre',
  })
  captionAppearance(caption, ctx)
  if (reveal && boxed && !ctx.measureInk) {
    Object.assign(plate.style, { position: 'absolute', inset: 0, zIndex: '-1',
      background: caption.style.background, borderRadius: 'inherit' })
    caption.style.background = 'transparent'
  }
  let previousChunk, previousWord, previousWidth, previousSize, elements = []
  return {
    ready: Promise.resolve(),
    seek(t) {
      const chunk = chunks.find(({ start, end }) => start <= t && t < end)
      const anchor = ctx.layout ? 0.5 : captionAnchor(ctx.face(t), baseSize / ctx.size.height)
      caption.hidden = !chunk || anchor === undefined
      if (caption.hidden) return
      caption.style.top = `${anchor * 100}%`
      const wordSwap = theme.hookCaption === 'word-swap' && ctx.start + chunk.start < ctx.hookEnd
      const active = Math.max(0, chunk.starts.findLastIndex((start) => start - .03 <= t))
      const maxWidth = ctx.size.width * (ctx.layout?.width ?? (1 - safeArea.left - safeArea.right))
      const scale = ctx.layout?.scale ?? 1
      const size = baseSize * scale * (wordSwap ? 2 : 1)
      if (chunk !== previousChunk || (wordSwap && active !== previousWord) || maxWidth !== previousWidth || size !== previousSize) {
        previousChunk = chunk
        previousWord = active
        previousWidth = maxWidth
        previousSize = size
        const content = wordSwap ? chunk.words[active] : chunk.words.join(' ')
        const marked = new Set(chunk.words.filter((_, index) => chunk.inline[index]))
        const measure = (line, size) => line.split(' ').reduce((width, text, index) => width + (index ? bodyWidth(' ', size) : 0) +
          (marked.has(text) || emphasized(text) ? accentWidth(text, size * maxEmphasis) : bodyWidth(text, size)), 0)
        const { size: fitted, lines } = fitText(content, { width: maxWidth * .88, height: baseSize * scale * 2.7 },
          measure, { min: 1, max: size, lineHeight: 1.23 })
        caption.style.fontSize = `${fitted}px`
        words.style.display = 'inline-block'
        words.replaceChildren()
        let i = wordSwap ? active : 0
        elements = lines.flatMap((line, row) => {
          if (row) words.append('\n')
          return line.split(' ').map((text, column) => {
            if (column) words.append(' ')
            const element = document.createElement('span')
            const inline = chunk.inline[i]
            const ink = captionInk(element, text, inline)
            const highlights = inline || emphasized(text) ? ink : []
            element.style.display = 'inline-block'
            for (const part of highlights) {
              part.style.display = 'inline-block'
              part.style.fontFamily = 'var(--sc-font-emphasis)'
              part.style.fontWeight = 'var(--sc-font-emphasis-weight)'
              part.style.fontSize = `${maxEmphasis}em`
            }
            words.append(element)
            return { element, highlights, start: chunk.starts[i++] ?? chunk.end }
          })
        })
      }

      let right = 0, bottom = 0
      for (const { element, highlights, start } of elements) {
        const visible = reveal ? clamp((t - start + .03) / .09) : 1
        const impact = clamp((t - start + .03) / .25)
        element.style.opacity = String(visible)
        if (reveal && visible > 0) {
          right = Math.max(right, element.offsetLeft + element.offsetWidth)
          bottom = Math.max(bottom, element.offsetTop + element.offsetHeight)
        }
        for (const part of highlights) {
          const marked = theme.captionEmphasis === 'mark' && impact > 0
          part.style.background = marked && !ctx.measureInk
            ? `linear-gradient(${mark}, ${mark}) left / ${impact * 100}% 100% no-repeat` : 'none'
          part.style.borderRadius = '.13em'
          part.style.color = marked && impact >= .6 ? (explicitAccent ? textOnColor(explicitAccent) : 'var(--sc-text-on-accent)')
            : theme.captionEmphasis === 'mark' || impact === 0 ? 'inherit'
              : explicitAccent ?? (boxed ? 'var(--sc-accent-on-surface)' : 'var(--sc-accent-on-video)')
          part.style.webkitTextStroke = marked && impact >= .6 ? '0' : 'inherit'
          part.style.textShadow = marked && impact >= .6 ? 'none' : 'inherit'
          const emphasisScale = 1 + (maxEmphasis - 1) * impact
          part.style.transform = `scale(${emphasisScale / maxEmphasis})`
        }
      }
      if (reveal) {
        plate.hidden = right === 0
        plate.style.clipPath = `inset(0 ${Math.max(0, caption.offsetWidth - right - .3 * size)}px ${Math.max(0, caption.offsetHeight - bottom - .14 * size)}px 0 round var(--sc-radius))`
      }
      const entrance = wordSwap ? .74 + .26 * (1 - (1 - clamp((t - chunk.starts[active] + .03) / .18)) ** 3) : 1
      words.style.transform = wordSwap ? `scale(${entrance})` : 'none'
    },
  }
}
