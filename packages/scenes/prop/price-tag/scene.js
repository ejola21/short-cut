import { easeOutCubic } from '../../_kit/ease.mjs'
import { centered, element, facePixels, faceSide, fade, fittedLabel, frame, seekView } from '../../_kit/ui.mjs'

export function create(root, ctx) {
  const plane = frame(root, ctx, true)
  const { width, height } = ctx.size
  const size = width * .34
  const line = element(plane, { width: `${width * .004}px`, background: '#e6e6e6e6', position: 'absolute', top: 0,
    transformOrigin: 'top', boxShadow: '0 0 .06em #0005' })
  const tag = element(plane, { width: `${size}px`, height: `${size * 1.55}px`,
    background: '#fcf6e8', clipPath: 'polygon(50% 0,100% 18%,100% 100%,0 100%,0 18%)', textAlign: 'center' })
  element(tag, { margin: '12% auto 19%', width: '12%', aspectRatio: '1', borderRadius: '50%', background: '#3c3c3c' })
  fittedLabel(tag, ctx.params.text, size * .17, size * .88, 1, { margin: '0 auto', color: '#787880',
    textDecoration: 'line-through', textDecorationColor: '#ee2222', textDecorationThickness: '.13em' })
  fittedLabel(tag, ctx.params.to, size * .34, size * .9, 1, { margin: '.12em auto', color: ctx.params.color, fontFamily: 'Black Han Sans' })
  return seekView(root, (t) => {
    const face = facePixels(ctx, t)
    const x = faceSide(ctx, size, .145)
    const y = Math.max(height * .09, Math.min(height * .72 - size, face.y - face.w * .2)) * easeOutCubic(t / .5)
    const angle = (7 * Math.exp(-t * .6) + 1.5) * Math.sin(t * 2.2)
    const rad = angle * Math.PI / 180
    const alpha = fade(t, ctx.duration)
    Object.assign(line.style, { left: `${x}px`, height: `${y + size * .20}px`, transform: `rotate(${angle}deg)`, opacity: String(alpha) })
    centered(tag, x - Math.sin(rad) * y, y + size * .7, 1, angle, alpha)
  })
}
