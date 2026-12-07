import { back } from '../../_kit/ease.mjs'
import { art, clamp, fade, lines, scene, yellow } from '../../_kit/reel-text.mjs'
import { originalFont } from '../../_kit/user-fonts.mjs'

export function create(root, ctx) {
  const words = lines(ctx.params.text)
  const stage = art(root, ctx, { height: 450 })
  const gap = Math.min(0.5, ctx.duration * 0.6 / Math.max(1, words.length))
  const step = 0.92 / Math.max(1, words.length)
  const nodes = words.map((word, i) => stage.text(word, { x: 0.035, width: 0.93, y: 0.04 + i * step, height: step,
    size: (ctx.params.size ?? 0.12) * 1080, color: i % 2 ? ctx.params.color ?? yellow : 'white',
    family: originalFont(ctx, 'title.word-pop', 'text') }))
  return scene((t) => {
    nodes.forEach((node, i) => {
      const elapsed = t - 0.1 - i * gap
      const progress = back(elapsed / 0.3)
      node.style.opacity = String(clamp(elapsed / 0.1) * fade(ctx, t))
      node.style.transform = `rotate(${(i % 2 ? 4 : -3) * (1 - progress)}deg) scale(${0.5 + 0.5 * progress})`
    })
  })
}
