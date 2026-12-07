import { back } from '../../_kit/ease.mjs'
import { centered, element, faceBand, fade, fittedLabel, frame, label, seekView, softCard } from '../../_kit/ui.mjs'

export function create(root, ctx) {
  const plane = frame(root, ctx, true)
  const { width } = ctx.size
  const { text, from, speed, color } = ctx.params
  const w = width * .76
  const h = width * .19
  const panel = softCard(plane, { display: 'grid', gridTemplateRows: '1fr 1.6fr .55fr', textAlign: 'center', alignItems: 'center',
    width: `${w}px`, height: `${h}px`, padding: `0 ${h * .14}px ${h * .12}px`, borderRadius: `${h * .22}px` })
  fittedLabel(panel, text, h * .13, w * .9, 2, { color: '#787880' })
  const time = label(panel, '', { fontSize: `${h * .34}px`, fontWeight: 750, fontVariantNumeric: 'tabular-nums' })
  const bar = element(panel, { height: `${h * .09}px`, background: '#e2e2e7', borderRadius: '1em' })
  const fill = element(bar, { height: '100%', background: color, borderRadius: 'inherit' })
  const band = faceBand(ctx, h)
  return seekView(root, (t) => {
    const remain = Math.max(0, from - t * speed)
    time.textContent = [Math.floor(remain / 3600), Math.floor(remain / 60) % 60, Math.floor(remain) % 60]
      .map((n) => String(n).padStart(2, '0')).join(':')
    fill.style.width = `${100 * remain / from}%`
    const { y, scale } = band(t)
    centered(panel, width / 2, y, scale * (.8 + .2 * back(t / .3)) * (1 + .02 * Math.sin(t * 6)), 0, fade(t, ctx.duration))
  })
}
