import { easeOutCubic } from '../../_kit/ease.mjs'
import { centered, clamp, element, faceBand, facePixels, fade, fittedLabel, frame, label, parts, seekView, softCard } from '../../_kit/ui.mjs'

export function create(root, ctx) {
  const plane = frame(root, ctx, true)
  const { width, height } = ctx.size
  const { look, text, title } = ctx.params
  const toast = look === 'toast'
  const size = width * .76
  const messages = parts(text, 5).map((message) => {
    if (toast) return fittedLabel(plane, message, width * .042, size * .9, 2, {
      background: '#fffffff6', borderRadius: '999px', padding: '.42em .8em', boxShadow: '0 .2em .55em #0005', textAlign: 'center',
    })
    const card = softCard(plane, { background: '#f8f8fbdc', padding: '.35em .5em', width: `${size}px`, height: `${width * .122}px`,
      borderRadius: '.63em', fontSize: `${width * .034}px` })
    const header = element(card, { display: 'flex', gap: '.36em', alignItems: 'center', color: '#73737c', fontSize: '.72em' })
    label(header, '💬', { background: '#34c759', borderRadius: '.28em', padding: '.12em' })
    fittedLabel(header, title, width * .024, size * .58, 1)
    label(header, '방금', { marginLeft: 'auto' })
    fittedLabel(card, message, width * .034, size * .9, 2, { fontWeight: 750, margin: '.2em 0 0 .15em' })
    return card
  })
  const gap = toast ? Math.min(.5, ctx.duration * .6 / messages.length) : .7
  const rowHeight = width * (toast ? .078 : .122)
  const stackHeight = Math.max(1, rowHeight * messages.length * 1.12)
  const room = faceBand(ctx, stackHeight, 'top')
  return seekView(root, (t) => {
    const face = facePixels(ctx, t)
    const top = toast ? height * .08 : clamp(face.y - face.w * 1.2 - width * .13 * messages.length, height * .08, height * .38)
    const spot = ctx.occupied?.(t)?.length ? room(t) : { y: top + stackHeight / 2, scale: 1 }
    messages.forEach((node, i) => {
      const k = easeOutCubic((t - (toast ? .1 : .2) - gap * i) / .3)
      const offset = i * rowHeight * (toast ? .8 : 1.09) + rowHeight / 2 - (1 - k) * rowHeight - stackHeight / 2
      centered(node, width / 2, spot.y + offset * spot.scale, spot.scale, 0, k * fade(t, ctx.duration))
    })
  })
}
