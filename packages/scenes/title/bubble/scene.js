import { back } from '../../_kit/ease.mjs'
import { art, element, fade, ink, scene } from '../../_kit/reel-text.mjs'
import { originalFont } from '../../_kit/user-fonts.mjs'

export function create(root, ctx) {
  const left = (ctx.face(0)?.cx ?? 0.5) >= 0.5
  const bubble = art(root, ctx, { height: 240, width: 530, center: left ? 0.32 : 0.68, y: 0.25, side: 'above' })
  const card = element(bubble.stage, { position: 'absolute', inset: '10% 8% 23%', background: 'white',
    borderRadius: '24% / 40%', boxShadow: '0 4px 10px #0008' })
  const tail = element(card, { position: 'absolute', height: '30%', width: '16%', top: '89%', [left ? 'right' : 'left']: '21%',
    clipPath: left ? 'polygon(0 0,100% 0,100% 100%)' : 'polygon(0 0,100% 0,0 100%)', background: 'white' })
  tail.setAttribute('aria-hidden', 'true')
  bubble.text(ctx.params.text, { x: 0.13, width: 0.74, y: 0.15, height: 0.55, size: (ctx.params.size ?? 0.05) * 1080,
    color: ink, shadow: false, family: originalFont(ctx, 'title.bubble', 'text') })
  return scene((t) => {
    const progress = back(t / 0.3)
    bubble.stage.style.transform = `rotate(${(left ? -4 : 4) * (1 - progress)}deg) scale(${0.6 + 0.4 * progress})`
    bubble.stage.style.opacity = String(fade(ctx, t, 0.1))
  })
}
