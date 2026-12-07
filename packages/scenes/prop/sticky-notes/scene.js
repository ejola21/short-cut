import { back } from '../../_kit/ease.mjs'
import { centered, clamp, element, faceBand, facePixels, fade, fittedLabel, frame, parts, seekView } from '../../_kit/ui.mjs'

export function create(root, ctx) {
  const plane = frame(root, ctx, true)
  const { width, height } = ctx.size
  const size = width * ctx.params.size
  const colors = ['#ffec6e', '#ffaac8', '#a0dcff']
  const notes = parts(ctx.params.text, 6).map((text, i) => {
    const note = element(plane, { display: 'grid', placeItems: 'center', boxSizing: 'border-box',
      width: `${size}px`, height: `${size}px`, background: colors[i % 3],
      borderTop: `${size * .08}px solid #0001`, boxShadow: '0 .2em .45em #0006' })
    fittedLabel(note, text, size * .2, size * .8, 3, { fontFamily: 'Nanum Pen', textAlign: 'center' })
    return note
  })
  const band = faceBand(ctx, size * 1.05, 'bottom', .6)
  return seekView(root, (t) => {
    const face = facePixels(ctx, t)
    const { y, scale } = band(t)
    notes.forEach((note, i) => {
      const k = back((t - .1 - i * .3) / .3)
      const x = i < 2 ? width * (i ? .72 : .28) : width * (i === 2 ? .5 : i % 2 ? .28 : .72)
      const cy = i < 2 ? Math.max(height * .08 + size * .6, face.y - face.w * (i ? .5 : .9)) : y
      centered(note, x, cy, (i < 2 ? 1 : scale) * (.5 + .5 * k), [7, -6, 4][i % 3] + 2 * Math.sin(t * 1.5 + i),
        fade(t, ctx.duration) * clamp(k * 2))
    })
  })
}
