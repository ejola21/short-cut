import { back, easeOutCubic } from '../../_kit/ease.mjs'
import { centered, clamp, faceBand, fade, fittedLabel, frame, seekView } from '../../_kit/ui.mjs'
import { photo } from '../../_kit/reel-photos.mjs'

export function create(root, ctx) {
  const plane = frame(root, ctx, true)
  const { width, height } = ctx.size
  const count = ctx.params.count
  const cw = Math.min(width * .17, width * .85 / count)
  const ch = cw * 16 / 9
  const bar = ch * 1.15 + width * .1
  const cards = Array.from({ length: count }, (_, i) => photo(plane, ctx, i, cw, { broll: true }))
  const label = fittedLabel(plane, ctx.params.text, width * .045, width * .70, 2, {
    background: '#ffd60a', padding: '.45em .8em', borderRadius: '999px', textAlign: 'center', boxShadow: '0 .2em .5em #0005',
  })
  const band = faceBand(ctx, bar, 'bottom', .6)
  return seekView(root, (t) => {
    const { y, scale } = band(t)
    const cy = y + (ch * .6 - bar / 2) * scale
    const up = back((t - .4 - count * .12) / .4)
    cards.forEach((card, i) => {
      const k = easeOutCubic((t - .1 - i * .12) / .4)
      const lift = i === Math.floor(count / 2) ? up : 0
      centered(card, width / 2 + (i - (count - 1) / 2) * cw * 1.06 * scale,
        cy + (1 - k) * height * .3 - lift * cw * .3 * scale, scale * (1 + .08 * lift), 0, fade(t, ctx.duration) * clamp(k * 3))
    })
    centered(label, width / 2, cy + (ch * .5 + width * .057) * scale,
      scale * (.6 + .4 * up), 0, fade(t, ctx.duration) * clamp(up * 2))
  })
}
