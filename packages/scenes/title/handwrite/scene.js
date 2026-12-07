import { easeInOut, easeOutCubic } from '../../_kit/ease.mjs'
import { art, drawnStroke, drawing, element, fade, hand, scene } from '../../_kit/reel-text.mjs'

export function create(root, ctx) {
  const writing = art(root, ctx, { height: 370, y: 0.2, side: 'above' })
  const color = ctx.params.color ?? '#C82838'
  const text = writing.text(ctx.params.text, { x: 0.05, y: 0.02, width: 0.9, height: 0.76, size: 280, family: hand,
    weight: 400, color })
  const underline = drawnStroke(drawing(writing.stage), 'M 14 80 Q 37 84 57 79 T 87 78', color, 2.3)
  const crayon = element(writing.stage, { position: 'absolute', width: '24%', height: '14%', left: 0, top: '50%',
    clipPath: 'polygon(0 50%,17% 0,100% 0,100% 100%,17% 100%)',
    background: 'linear-gradient(90deg,#E03A44 22%,#A81728 22% 29%,#E03A44 29% 88%,#A81728 88% 95%,#E03A44 95%)',
    transformOrigin: '0 50%' })
  return scene((t) => {
    const progress = easeInOut((t - 0.05) / 0.8)
    const away = easeInOut((t - 1.1) / 0.3)
    const row = text.firstElementChild
    const left = row?.offsetLeft ?? 0
    const length = row?.offsetWidth ?? writing.w
    text.style.clipPath = `inset(0 max(0px, calc(100% - ${left + length * progress}px)) 0 0)`
    text.style.visibility = progress > 0 ? 'visible' : 'hidden'
    underline(easeOutCubic((t - 0.9) / 0.25))
    crayon.style.transform = `translate(${text.offsetLeft + left + length * progress + writing.w * away * 0.6}px, ${writing.h * (Math.sin(t * 30) * 0.06 + away * 0.35)}px) rotate(38deg)`
    crayon.style.opacity = String(1 - away)
    writing.stage.style.opacity = String(fade(ctx, t, 0.02))
  })
}
