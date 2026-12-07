import { chunkCaption } from '../../_kit/caption-panel.mjs'
import { timedCaptionChunks, timedCaptionEmphasis } from '../../_kit/captions.mjs'
import { back } from '../../_kit/ease.mjs'
import { art, clamp, element, scene } from '../../_kit/reel-text.mjs'

export function create(root, ctx) {
  if (ctx.params.maxChars !== undefined) {
    const emphasized = timedCaptionEmphasis(ctx.params)
    const segments = ctx.transcript?.segments ?? []
    const sample = ctx.params.sampleText?.split('|').filter((line) => line.trim()) ?? []
    const span = ctx.duration / sample.length
    const chunks = segments.length || !sample.length ? timedCaptionChunks(segments, ctx.params.maxChars) :
      sample.map((line, i) => {
        const start = i * span
        const words = line.trim().split(/\s+/u)
        return { start, end: (i + 1) * span, words: words.map((text, j) =>
          ({ text, start: start + .8 * span * j / words.length })) }
      })
    const scaleTo = ctx.params.emphScale ?? 1.55
    const glyphs = chunks.flatMap(({ words }) => words.map(({ text }) => text)).join(' ')
    const families = new Set([ctx.theme?.fontDisplay ?? 'Pretendard', 'Pretendard'])
    const ready = Promise.all([...families].map((family) => document.fonts.load(`900 48px "${family}"`, glyphs)))
    let current
    let layout
    let overlay
    let animated = []
    const captionScene = scene((t) => {
      const next = chunks.find(({ start, end }) => t >= start && t < end)
      if (next !== current || layout !== ctx.layout) {
        current = next
        layout = ctx.layout
        root.replaceChildren()
        overlay = null
        animated = []
        if (next) {
          const caption = art(root, ctx, { height: 196, y: 0.72, side: 'below' })
          const words = next.words.map(({ text }) => text)
          const captionLine = caption.text(words.join(' '), { x: 0.045, width: 0.91, y: 0.035, height: 0.89,
            size: 71, weight: 900, fitScale: scaleTo })
          overlay = captionLine
          captionLine.style.textShadow = '0 .065em .22em #000, 0 .10em .25em #000b'
          let index = 0
          for (const row of captionLine.children) {
            const pieces = row.textContent.split(' ')
            row.replaceChildren()
            pieces.forEach((text, i) => {
              if (i) row.append(' ')
              const word = next.words[index++]
              const active = emphasized(text)
              const node = element(row, { display: 'inline-block', transformOrigin: 'center 82%' }, 'span')
              node.textContent = text
              if (active && word) animated.push({ node, start: word.start })
            })
          }
        }
      }
      if (!next || !overlay) return
      overlay.style.opacity = String(clamp((t - next.start) / 0.08) * clamp((next.end - t) / 0.08))
      for (const { node, start } of animated) {
        const p = Math.min(1, back((t - start + 0.03) / 0.25))
        node.style.fontSize = `${1 + (scaleTo - 1) * p}em`
        node.style.color = p > 0 ? ctx.params.emphasisColor ?? 'white' : 'white'
      }
    })
    return { ...captionScene, ready }
  }
  return chunkCaption(root, ctx, true)
}
