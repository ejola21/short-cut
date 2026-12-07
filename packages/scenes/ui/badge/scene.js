import { back, easeOutCubic } from '../../_kit/ease.mjs'
import { countUp } from '../../_kit/numbers.mjs'
import { centered, clamp, element, facePixels, faceSide, fade, fittedLabel, frame, pill, seekView } from '../../_kit/ui.mjs'

export function create(root, ctx) {
  const plane = frame(root, ctx, true)
  const { width, height } = ctx.size
  const { size, to, text } = ctx.params
  const w = width * size
  const icon = element(plane, { position: 'absolute', width: `${w}px`, height: `${w}px`, borderRadius: '22%',
    background: 'linear-gradient(155deg,#fa4081,#b78ad5 69%,#b0408c)', boxShadow: '0 .3em .55em #0007', display: 'grid', placeItems: 'center' })
  const camera = element(icon, { width: '60%', height: '60%', boxSizing: 'border-box', border: `${w * .055}px solid white`,
    borderRadius: '27%', position: 'relative', display: 'grid', placeItems: 'center' })
  element(camera, { boxSizing: 'border-box', width: '59%', height: '59%', border: `${w * .055}px solid white`, borderRadius: '50%' })
  element(camera, { position: 'absolute', top: '8%', right: '7%', width: '14%', aspectRatio: '1', background: 'white', borderRadius: '50%' })
  const badge = pill(plane, '', { background: '#ee2222', color: '#fff', boxShadow: 'none', border: '.09em solid white',
    fontSize: `${w * .17}px`, padding: '.2em .55em', fontWeight: 750, maxWidth: `${w}px` })
  const caption = fittedLabel(plane, text, width * .036, width * .25, 2, { color: 'white', textAlign: 'center', textShadow: '0 .07em .14em #000b' })
  return seekView(root, (t) => {
    const p = (t - .2) / Math.max(.6, ctx.duration * .6)
    const face = facePixels(ctx, t)
    const x = faceSide(ctx, w, .15)
    const y = Math.max(height * .08 + w * .8, face.y - face.w * .6)
    centered(icon, x, y, .6 + .4 * back(t / .3), 6 * Math.sin(t * 25) * (1 - clamp(p)), fade(t, ctx.duration))
    badge.textContent = countUp('0', to, easeOutCubic(p))
    const side = x > width / 2 ? -1 : 1
    centered(badge, x + side * w * .42, y - w * .42, 1 + .08 * Math.sin(t * 30), 0, p > 0 ? fade(t, ctx.duration) : 0)
    centered(caption, x, y + w * .72, 1, 0, fade(t - .3, ctx.duration - .3, .2))
  })
}
