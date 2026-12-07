import { easeOutCubic } from '../../_kit/ease.mjs'
import { art, element, fade, lines, mono, red, scene } from '../../_kit/reel-text.mjs'
import { appendEmojiText } from '../../_kit/emoji/index.mjs'

export function create(root, ctx) {
  const ticker = art(root, ctx, { height: 100, y: 0.775 })
  const strip = element(ticker.stage, { position: 'absolute', inset: '13% 1%', background: '#17171DED', overflow: 'hidden' })
  const belt = element(strip, { position: 'absolute', left: '25%', right: 0, top: 0, bottom: 0, overflow: 'hidden' })
  const content = element(belt, { height: '100%', position: 'absolute', display: 'flex', alignItems: 'center',
    whiteSpace: 'nowrap', font: `700 ${ticker.unit * 38}px ${mono}` })
  const text = lines(ctx.params.text).join('   ·   ')
  const entries = Array.from({ length: 4 }, () => {
    const node = element(content, { paddingRight: '2em' }, 'span')
    appendEmojiText(node, text || ' ')
    return node
  })
  const tag = ticker.text(ctx.params.tag, { x: 0.01, width: 0.24, y: 0.13, height: 0.74, size: 43, shadow: false })
  tag.style.background = ctx.params.color ?? red
  return scene((t) => {
    const width = entries[0].offsetWidth
    const period = Math.max(1, width)
    content.style.transform = `translateX(${-(t * ctx.size.width * (ctx.params.speed ?? 0.22) % period)}px)`
    ticker.stage.style.transform = `translateX(${(easeOutCubic(t / 0.3) - 1) * 100}%)`
    ticker.stage.style.opacity = String(fade(ctx, t, 0.1))
  })
}
