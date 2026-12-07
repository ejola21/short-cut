import { easeOutCubic } from '../../_kit/ease.mjs'
import { art, blue, element, fade, ink, scene } from '../../_kit/reel-text.mjs'

export function create(root, ctx) {
  const lower = art(root, ctx, { height: 180, y: 0.749 })
  const name = lower.text(ctx.params.text, { x: 0.025, width: 0.67, y: 0.06, height: 0.50, size: 75, align: 'left', shadow: false })
  const sub = lower.text(ctx.params.sub, { x: 0.025, width: 0.82, y: 0.56, height: 0.38, size: 42, align: 'left', color: ink, shadow: false })
  for (const [node, color] of [[name, ctx.params.color ?? blue], [sub, 'white']]) {
    const bar = element(node, { position: 'absolute', inset: '1% 2% 1% 0', background: color, transform: 'skewX(-8deg)', zIndex: '-1' })
    node.style.isolation = 'isolate'
    bar.setAttribute('aria-hidden', 'true')
    for (const row of node.children) row.style.marginLeft = '4%'
  }
  return scene((t) => {
    lower.stage.style.opacity = String(fade(ctx, t, 0.1))
    name.style.transform = `translateX(${(easeOutCubic(t / 0.4) - 1) * 110}%)`
    sub.style.transform = `translateX(${(easeOutCubic((t - 0.05) / 0.4) - 1) * 110}%)`
  })
}
