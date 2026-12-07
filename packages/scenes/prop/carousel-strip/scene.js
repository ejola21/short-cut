import { easeOutCubic } from '../../_kit/ease.mjs'
import { centered, element, faceBand, fade, fittedLabel, frame, seekView } from '../../_kit/ui.mjs'
import { photo } from '../../_kit/reel-photos.mjs'

export function create(root, ctx) {
  const plane = frame(root, ctx, true)
  const { width } = ctx.size
  const { size, speed, text } = ctx.params
  const cw = width * size
  const ch = cw * 16 / 9
  const total = Math.max(4, ctx.stills?.length || 5)
  const cards = Array.from({ length: total + 2 }, (_, i) => photo(plane, ctx, (i + total - 1) % total, cw, { broll: true }))
  const title = fittedLabel(plane, text, width * .038, width * .7, 2, { padding: '.35em .8em',
    borderRadius: '999px', background: '#fff', textAlign: 'center', boxShadow: '0 .2em .4em #0004' })
  const row = element(plane, { display: 'flex', gap: '.35em', alignItems: 'center' })
  const dots = Array.from({ length: total }, () => element(row, { width: '.4em', height: '.4em', background: '#fff', borderRadius: '50%' }))
  const band = faceBand(ctx, ch + cw * .22 + width * .05, 'bottom', .6)
  return seekView(root, (t) => {
    const { y, scale } = band(t)
    const k = easeOutCubic(t / .35)
    const slope = t * speed % total
    const alpha = fade(t, ctx.duration)
    cards.forEach((card, i) => centered(card, width / 2 + (i - 1 - slope) * cw * 1.08 * scale + (1 - k) * width * .5,
      y, scale, 0, alpha))
    dots.forEach((dot, i) => {
      const current = i === Math.floor(slope)
      dot.style.opacity = current ? '1' : '.47'
      dot.style.scale = current ? '1.6' : '1'
    })
    centered(row, width / 2, y + (ch / 2 + cw * .12) * scale, scale, 0, alpha * k)
    centered(title, width / 2, y - (ch / 2 + width * .028) * scale, scale, 0, alpha * k)
  })
}
