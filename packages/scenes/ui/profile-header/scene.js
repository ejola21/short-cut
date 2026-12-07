import { back, easeOutCubic } from '../../_kit/ease.mjs'
import { countUp } from '../../_kit/numbers.mjs'
import { centered, clamp, element, faceBand, faceChip, fade, fittedLabel, frame, label, seekView, softCard } from '../../_kit/ui.mjs'

export function create(root, ctx) {
  const plane = frame(root, ctx, true)
  const { width } = ctx.size
  const { name, handle, text, sub } = ctx.params
  const w = width * .76
  const h = width * .3
  const panel = softCard(plane, { padding: `${h * .12}px`, width: `${w}px`, height: `${h}px`, borderRadius: `${h * .14}px` })
  const row = element(panel, { display: 'flex', justifyContent: 'space-between', gap: '.3em' })
  faceChip(row, ctx, h * .42)
  const counts = text.split('|')
  const labels = sub.split('|')
  const cells = Array.from({ length: 3 }, (_, i) => {
    const cell = element(row, { width: '18%', paddingTop: '.4em', textAlign: 'center' })
    const stat = fittedLabel(cell, counts[i] ?? '0', h * .13, w * .16, 1, { fontWeight: 750 })
    fittedLabel(cell, labels[i] ?? '', h * .08, w * .16, 2, { color: '#787880' })
    return stat
  })
  fittedLabel(panel, name, h * .11, w * .3, 2, { marginTop: '.65em', fontWeight: 750 })
  fittedLabel(panel, handle, h * .08, w * .3, 2, { marginTop: '.25em', color: '#787880' })
  const button = label(panel, '', { position: 'absolute', left: '39%', right: '5%', top: '57%', height: '20%',
    borderRadius: '.6em', display: 'grid', placeItems: 'center', fontSize: `${h * .1}px`, fontWeight: 750 })
  const band = faceBand(ctx, h, 'bottom', .6)
  return seekView(root, (t) => {
    const at = ctx.duration * .6
    const on = t >= at
    const k = easeOutCubic((t - .2) / .8)
    cells.forEach((stat, i) => { stat.textContent = countUp('0', counts[i] ?? '0', k) })
    button.textContent = on ? '팔로잉' : '팔로우'
    button.style.background = on ? '#ebebf0' : '#0a84ff'
    button.style.color = on ? '#19191e' : 'white'
    const pulse = 1 - .06 * Math.sin(Math.PI * clamp((t - at) / .25))
    const { y, scale } = band(t)
    centered(panel, width / 2, y, scale * pulse * (.8 + .2 * back(t / .3)), 0, fade(t, ctx.duration))
  })
}
