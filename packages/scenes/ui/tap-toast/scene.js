import { back } from '../../_kit/ease.mjs'
import { centered, check, clamp, element, faceBand, fade, fittedLabel, frame, pill, seekView, tapPointer } from '../../_kit/ui.mjs'

export function create(root, ctx) {
  const plane = frame(root, ctx, true)
  const { width } = ctx.size
  const bookmark = ctx.params.look === 'bookmark'
  const h = width * (bookmark ? .26 : .16)
  const band = faceBand(ctx, h)
  const main = bookmark ? element(plane, {}, undefined, 'canvas') : pill(plane, '', { fontSize: `${width * .042}px` })
  if (bookmark) {
    main.width = Math.ceil(width * .16)
    main.height = Math.ceil(width * .2)
  } else fittedLabel(main, '🔗 ' + ctx.params.text, width * .042, width * .67, 2)
  const toast = pill(plane, '', { background: bookmark ? '#fffffff6' : '#34d366', color: bookmark ? '#19191e' : '#fff',
    fontSize: `${width * .045}px`, display: 'flex', alignItems: 'center', gap: '.35em' })
  if (!bookmark) check(toast)
  fittedLabel(toast, bookmark ? '🔖 ' + ctx.params.text : ctx.params.to, width * .045, width * .70, 2)
  const pointer = tapPointer(plane, ctx)
  const at = ctx.duration * (bookmark ? .4 : .45)
  return seekView(root, (t) => {
    const { y, scale } = band(t)
    const on = t >= at
    const pulse = 1 + (bookmark ? .25 : -.08) * Math.sin(Math.PI * clamp((t - at) / .30))
    const mainY = y + h * (bookmark ? -.16 : .23) * scale
    const toastY = y + h * (bookmark ? .47 : -.26) * scale
    if (bookmark) {
      const g = main.getContext('2d')
      const w = main.width
      const h = main.height
      g.clearRect(0, 0, w, h)
      g.beginPath()
      g.moveTo(w * .12, h * .08)
      g.lineTo(w * .88, h * .08)
      g.lineTo(w * .88, h * .90)
      g.lineTo(w * .5, h * .69)
      g.lineTo(w * .12, h * .90)
      g.closePath()
      g.lineWidth = w * .085
      g.strokeStyle = '#fff'
      g.fillStyle = on ? '#fff' : 'transparent'
      g.fill()
      g.stroke()
    }
    centered(main, width / 2, mainY, scale * pulse * (.8 + .2 * back(t / .3)), 0, fade(t, ctx.duration))
    const q = back((t - at - (bookmark ? .15 : .1)) / .3)
    centered(toast, width / 2, toastY, scale * (.7 + .3 * q), 0, fade(t, ctx.duration) * clamp(q * 2))
    pointer(t, at, width * (bookmark ? .516 : .60), mainY + h * .04 * scale)
  })
}
