import { easeOutCubic } from '../../_kit/ease.mjs'
import { centered, clamp, element, faceBand, faceChip, fade, fittedLabel, frame, seekView } from '../../_kit/ui.mjs'
import { safeArea } from '../../_kit/safe-area.mjs'

export function create(root, ctx) {
  const plane = frame(root, ctx, true)
  const { width, height } = ctx.size
  const { count, at, text, sub } = ctx.params
  const u = width / 100
  const card = element(plane, { width: '76%', height: `${16 * u}px`, color: 'white', textShadow: '0 .07em .14em #0008' })
  const rail = element(card, { marginTop: `${2 * u}px`, display: 'flex', gap: `${1.2 * u}px` })
  const segments = Array.from({ length: count }, () => {
    const base = element(rail, { flex: 1, height: `${.8 * u}px`, borderRadius: '1em', background: '#ffffff6e' })
    return element(base, { height: '100%', borderRadius: '1em', background: '#fff' })
  })
  const profile = element(card, { marginTop: `${2.2 * u}px`, display: 'flex', gap: `${2 * u}px`, alignItems: 'center' })
  faceChip(profile, ctx, 8 * u)
  fittedLabel(profile, text, 3.4 * u, 39 * u, 2, { fontWeight: 750 })
  fittedLabel(profile, sub, 3.2 * u, 17 * u, 2, { color: '#dcdce1' })
  const close = element(profile, { marginLeft: 'auto', position: 'relative', width: `${4 * u}px`, height: `${4 * u}px` })
  for (const angle of [-45, 45]) element(close, { position: 'absolute', top: '46%', width: '100%', height: '8%',
    background: '#fff', rotate: `${angle}deg` })
  const room = faceBand(ctx, 16 * u, 'top', 0, true)
  return seekView(root, (t) => {
    const k = easeOutCubic(t / .3)
    segments.forEach((segment, i) => {
      segment.style.width = i < at ? '100%' : i === at ? `${100 * clamp(t / ctx.duration)}%` : '0'
    })
    const spot = ctx.occupied?.(t)?.length ? room(t) : { y: height * safeArea.top + 8 * u, scale: 1 }
    centered(card, width / 2, spot.y - (1 - k) * 2 * u, spot.scale, 0, k * fade(t, ctx.duration, .001))
  })
}
