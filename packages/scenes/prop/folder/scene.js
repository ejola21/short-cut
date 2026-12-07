import { back, easeOutCubic } from '../../_kit/ease.mjs'
import { centered, clamp, element, faceBand, fade, fittedLabel, frame, parts, seekView, softCard } from '../../_kit/ui.mjs'

export function create(root, ctx) {
  const plane = frame(root, ctx, true)
  const { width } = ctx.size
  const size = width * .42
  const color = ctx.params.color
  const files = parts(ctx.params.text, 6).map((text) => fittedLabel(plane, (text.endsWith('.pdf') ? '📄 ' : '🗂️ ') + text,
    width * .04, width * .2, 2, { background: '#fffffff8', padding: '.45em .6em', borderRadius: '.36em', boxShadow: '0 .2em .5em #0004' }))
  const folder = softCard(plane, { width: `${size}px`, height: `${size * .6}px`, borderRadius: '.65em',
    background: color, display: 'grid', placeItems: 'center', zIndex: '1', padding: 0 })
  element(folder, { position: 'absolute', bottom: '98%', left: 0, width: '42%', height: '27%', borderRadius: '.5em .5em 0 0',
    background: `color-mix(in srgb,${color} 80%,black)` })
  fittedLabel(folder, ctx.params.title, size * .13, size * .9, 2)
  const band = faceBand(ctx, size * .94, 'bottom', .6)
  return seekView(root, (t) => {
    const { y, scale } = band(t)
    const fy = y + size * .108 * scale
    files.forEach((chip, i) => {
      const q = easeOutCubic((t - .35 - i * .12) / .45)
      const offset = i - (files.length - 1) / 2
      centered(chip, width / 2 + offset * width * Math.min(.3, .54 / Math.max(1, files.length - 1)) * scale * q,
        fy - size * .72 * scale * (.45 + q * (i % 2 ? .3 : .5)),
        scale * (.6 + .4 * q), -offset * 6 * q, fade(t, ctx.duration) * clamp(q * 2))
    })
    centered(folder, width / 2, fy, scale * (.7 + .3 * back(t / .3)), 0, fade(t, ctx.duration))
  })
}
