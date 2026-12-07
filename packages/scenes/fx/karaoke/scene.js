import { art, clamp, element, fade, lines, scene, yellow } from '../../_kit/reel-text.mjs'
import { appendEmojiText } from '../../_kit/emoji/index.mjs'

export function create(root, ctx) {
  const karaoke = art(root, ctx, { height: 225 })
  const caption = karaoke.text(lines(ctx.params.text).join('\n'), { x: 0.035, width: 0.93,
    y: 0.07, height: 0.86, size: (ctx.params.size ?? 0.068) * 1080 })
  const words = [...caption.children].flatMap((row) => {
    const text = row.textContent
    row.replaceChildren()
    return text.split(' ').map((word, i) => {
      if (i) row.append(' ')
      const node = element(row, { borderRadius: '0.1em' }, 'span')
      appendEmojiText(node, word)
      return node
    })
  })
  return scene((t) => {
    const current = Math.min(words.length - 1, Math.floor(clamp((t - 0.1) / Math.max(0.3, ctx.duration - 0.5)) * words.length))
    words.forEach((node, i) => {
      node.style.color = i === current ? '#161618' : 'white'
      node.style.background = i === current ? ctx.params.color ?? yellow : 'transparent'
      node.style.textShadow = i === current ? 'none' : 'inherit'
    })
    karaoke.stage.style.opacity = String(fade(ctx, t))
  })
}
