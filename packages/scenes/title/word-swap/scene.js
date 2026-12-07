import { easeOutCubic } from '../../_kit/ease.mjs'
import { art, element, fade, lines, scene, yellow } from '../../_kit/reel-text.mjs'
import { originalFont } from '../../_kit/user-fonts.mjs'

export function create(root, ctx) {
  const words = lines(ctx.params.words)
  const strip = art(root, ctx, { height: 220 })
  const size = (ctx.params.size ?? 0.095) * 1080
  strip.text(ctx.params.text, { x: 0.02, width: 0.50, y: 0.18, height: 0.64, size, align: 'right' })
  const mask = element(strip.stage, { position: 'absolute', inset: '18% 2% 18% 54%', overflow: 'hidden' })
  const replacements = words.map((word) => {
    const node = strip.text(word, { parent: mask, width: 0.43, height: 0.62, size, align: 'left',
      color: ctx.params.color ?? yellow, family: originalFont(ctx, 'title.word-swap', 'words') })
    node.style.width = '100%'
    node.style.height = '100%'
    return node
  })
  const per = Math.max(0.4, (ctx.duration - 0.3) / Math.max(1, words.length))
  return scene((t) => {
    const elapsed = Math.max(0, t - 0.2)
    const index = Math.min(Math.max(0, words.length - 1), Math.floor(elapsed / per))
    const progress = easeOutCubic((elapsed - index * per) / 0.25)
    replacements.forEach((node, i) => {
      node.style.visibility = i === index || i === index - 1 && progress < 1 ? 'visible' : 'hidden'
      node.style.transform = `translateY(${i === index ? 100 * (1 - progress) : -100 * progress}%)`
    })
    strip.stage.style.opacity = String(fade(ctx, t))
  })
}
