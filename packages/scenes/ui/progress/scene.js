import { back, easeInOut } from '../../_kit/ease.mjs'
import { centered, check, clamp, element, faceBand, fade, fittedLabel, frame, label, seekView, softCard } from '../../_kit/ui.mjs'

export function create(root, ctx) {
  const plane = frame(root, ctx, true)
  const { width } = ctx.size
  const { look, text, sub, to } = ctx.params
  if (look === 'spinner') {
    const card = softCard(plane, { padding: '.5em .75em', borderRadius: '999px', display: 'flex', gap: '.5em', alignItems: 'center',
      fontSize: `${width * .045}px` })
    const circle = element(card, { boxSizing: 'border-box', width: '1.65em', height: '1.65em', borderRadius: '50%',
      display: 'grid', placeItems: 'center', border: '.24em solid #0002', flex: 'none' })
    const mark = check(circle, 'white')
    const pending = fittedLabel(card, text, width * .045, width * .57, 2)
    const completed = fittedLabel(card, to, width * .045, width * .57, 2)
    const at = ctx.duration * .55
    const band = faceBand(ctx, width * .12)
    return seekView(root, (t) => {
      const on = t >= at
      completed.style.display = on ? 'block' : 'none'
      pending.style.display = on ? 'none' : 'block'
      circle.style.background = on ? '#34d366' : 'transparent'
      circle.style.borderColor = on ? '#34d366' : '#19191e #0002 #0002 #0002'
      circle.style.rotate = on ? '0deg' : `${t * 420}deg`
      mark.style.display = on && back((t - at) / .35) > .3 ? 'block' : 'none'
      const { y, scale } = band(t)
      centered(card, width / 2, y, scale * (.8 + .2 * back(t / .3)) * (1 + .15 * Math.sin(Math.PI * clamp((t - at) / .35))),
        0, fade(t, ctx.duration))
    })
  }
  const w = width * .76
  const h = width * .2
  const card = softCard(plane, { width: `${w}px`, height: `${h}px`, padding: `${h * .16}px ${h * .14}px`,
    borderRadius: `${h * .2}px`, background: '#fffffff5' })
  const row = element(card, { display: 'flex', alignItems: 'center', gap: `${h * .14}px`, height: '68%' })
  const icon = label(row, '', { fontSize: `${h * .34}px`, flex: 'none' })
  const downloading = label(icon, '⬇️')
  const complete = label(icon, '✅')
  const labels = element(row, { minWidth: '0' })
  fittedLabel(labels, text, h * .15, w - h * .8, 2, { fontWeight: 750 })
  const status = element(labels, { display: 'flex', alignItems: 'center', gap: '.4em',
    fontSize: `${h * .12}px`, color: '#787880', marginTop: '.35em' })
  const progress = label(status, '', { flex: 'none' })
  fittedLabel(status, sub, h * .12, w - h * 1.56, 2)
  const track = element(card, { height: `${h * .12}px`, borderRadius: '999px', background: '#e2e2e7', marginTop: `${h * .07}px` })
  const fill = element(track, { height: '100%', borderRadius: 'inherit' })
  const band = faceBand(ctx, h)
  return seekView(root, (t) => {
    const p = easeInOut((t - .2) / Math.max(.5, ctx.duration * .6))
    const on = p >= 1
    downloading.style.display = on ? 'none' : 'block'
    complete.style.display = on ? 'block' : 'none'
    progress.textContent = on ? '다운로드 완료 ·' : Math.floor(p * 100) + '% ·'
    fill.style.background = on ? '#34d366' : '#0a84ff'
    fill.style.width = `${p * 100}%`
    const { y, scale } = band(t)
    centered(card, width / 2, y, scale * (.8 + .2 * back(t / .3)), 0, fade(t, ctx.duration))
  })
}
