import { back } from '../../_kit/ease.mjs'
import { centered, element, faceBand, faceChip, fade, fittedLabel, frame, label, seekView, softCard } from '../../_kit/ui.mjs'

export function create(root, ctx) {
  const plane = frame(root, ctx, true)
  const { width } = ctx.size
  const { text, reply, link, name } = ctx.params
  const w = width * .76
  const h = width * .66
  const u = width / 200
  const panel = softCard(plane, { width: `${w}px`, height: `${h}px`, borderRadius: `${24 * u}px`, background: '#fffffffA',
    padding: 0, overflow: 'hidden' })
  const header = element(panel, { height: `${38 * u}px`, display: 'flex', alignItems: 'center', gap: `${6 * u}px`,
    padding: `0 ${12 * u}px`, borderBottom: `${u}px solid #e2e2e7` })
  faceChip(header, ctx, 22 * u)
  const identity = element(header, { minWidth: '0' })
  fittedLabel(identity, name, 9 * u, w * .65, 2, { fontWeight: 760 })
  label(identity, '보통 몇 분 안에 답장', { color: '#787880', fontSize: `${7 * u}px` })
  const messages = element(panel, { display: 'flex', flexDirection: 'column', gap: `${6 * u}px`, padding: `${8 * u}px ${12 * u}px` })
  const message = (text, mine) => fittedLabel(messages, text, 8 * u, w * .63, 3, {
    padding: `${4 * u}px ${6 * u}px`, alignSelf: mine ? 'end' : 'start', borderRadius: `${6 * u}px`,
    background: mine ? '#0a84ff' : '#ebebf0', color: mine ? 'white' : '#19191e',
  })
  const outgoing = message(text, true)
  const typing = element(messages, { display: 'flex', gap: `${4 * u}px`, padding: `${5 * u}px ${6 * u}px` })
  const dots = Array.from({ length: 3 }, () => element(typing, { width: `${6.4 * u}px`, height: `${6.4 * u}px`, background: '#aaaab0', borderRadius: '50%' }))
  const response = message(reply, false)
  const chip = fittedLabel(messages, link, 7.6 * u, w * .72, 2, { alignSelf: 'start', background: '#0a84ff', color: 'white',
    fontWeight: 740, padding: `${4 * u}px ${6 * u}px`, borderRadius: `${4 * u}px` })
  const band = faceBand(ctx, h, 'bottom', .6)
  return seekView(root, (t) => {
    outgoing.style.display = t >= .2 ? 'block' : 'none'
    outgoing.style.scale = String(.7 + .3 * back((t - .2) / .3))
    typing.style.display = t >= .9 && t < 1.6 ? 'flex' : 'none'
    dots.forEach((dot, i) => { dot.style.scale = String(1 + .5 * Math.max(0, Math.sin(t * 9 - i * 1.2))) })
    response.style.display = t >= 1.6 ? 'block' : 'none'
    response.style.scale = String(.7 + .3 * back((t - 1.6) / .3))
    chip.style.display = t >= 1.95 ? 'block' : 'none'
    const { y, scale } = band(t)
    centered(panel, width / 2, y, scale * (.85 + .15 * back(t / .3)), 0, fade(t, ctx.duration))
  })
}
