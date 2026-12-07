import { back } from '../../_kit/ease.mjs'
import { centered, check, clamp, element, faceBand, faceChip, fade, fittedLabel, frame, label, seekView, softCard, tapPointer } from '../../_kit/ui.mjs'

export function followCard(root, ctx) {
  const plane = frame(root, ctx)
  const { width } = ctx.size
  const { name, handle, color, at, role, pos } = ctx.params
  const av = width * .11
  const h = width * .158
  const estimate = (str, font) => [...str].reduce((n, char) => n + (/[\x00-\x7f]/u.test(char) ? .55 : 1), 0) * font
  const tw = Math.min(width * .27, Math.max(width * .12, estimate(name, width * .046), estimate(handle, width * .032)))
  const w = width * .49 + tw
  const card = softCard(plane, { display: 'flex', alignItems: 'center', gap: `${width * .03}px`, padding: `0 ${width * .03}px`,
    width: `${w}px`, height: `${h}px`, borderRadius: `${h * .3}px`, background: '#fffffff6' })
  faceChip(card, ctx, av)
  const names = element(card, { flex: '1', minWidth: 0 })
  fittedLabel(names, name, width * .046, tw, 1, { fontWeight: 760 })
  fittedLabel(names, handle, width * .032, tw, 1, { color: '#787880', marginTop: '.3em' })
  if (role) fittedLabel(names, role, width * .025, tw, 1, { color, marginTop: '.18em' })
  const button = element(card, { width: `${width * .26}px`, height: `${h * .56}px`, flex: 'none',
    display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '.25em', borderRadius: '.7em', fontWeight: 750 })
  const state = label(button, '')
  const mark = check(button)
  const pointer = tapPointer(plane, ctx)
  const band = faceBand(ctx, h, 'bottom', .5, pos === 'top')
  const tapAt = at ?? ctx.duration * (role ? .6 : .45)
  return seekView(root, (t) => {
    const { y, scale } = band(t)
    const following = t >= tapAt
    const bounce = following ? 1 - .06 * Math.sin(Math.PI * clamp((t - tapAt) / .3)) : 1
    const currentScale = scale * (.7 + .3 * back(t / .3)) * bounce
    button.style.background = following ? '#e8e8ed' : color
    button.style.color = following ? '#19191e' : 'white'
    state.textContent = following ? '팔로잉' : '팔로우'
    mark.style.display = following ? 'inline-block' : 'none'
    centered(card, width / 2, y, currentScale, 0, fade(t, ctx.duration))
    pointer(t, tapAt, width / 2 + (w / 2 - width * .16) * currentScale, y)
  })
}
