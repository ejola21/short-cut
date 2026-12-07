import { back, easeOutCubic } from '../../_kit/ease.mjs'
import { centered, check, clamp, element, faceBand, facePixels, fade, fittedLabel, frame, label, parts, pill, seekView } from '../../_kit/ui.mjs'
import { safeArea } from '../../_kit/safe-area.mjs'

export function create(root, ctx) {
  const plane = frame(root, ctx, true)
  const { width, height } = ctx.size
  const size = width * .76
  const u = size / 100
  const limit = height * (1 - safeArea.bottom)
  const face = facePixels(ctx, 0)
  const lowerRoom = limit - face.y - face.w * .88
  const upperEdge = face.y - face.w * 1.1
  const above = lowerRoom < 35 * u && upperEdge - height * safeArea.top > lowerRoom
  const bottom = above ? Math.min(limit, upperEdge) : limit
  const h = clamp(above ? bottom - height * safeArea.top : lowerRoom, 35 * u, 72 * u)
  const v = h / 72
  const viewport = element(plane, { position: 'absolute', inset: `0 0 ${height - bottom}px`, overflow: 'hidden' })
  const sheet = element(viewport, { width: `${size}px`, height: `${h}px`, borderRadius: `${5 * u}px ${5 * u}px 0 0`,
    color: '#19191e', background: '#f6f6f9fc', display: 'grid', gridTemplateRows: '8% 41% 1fr', boxShadow: '0 .3em .8em #0004' })
  element(sheet, { width: '10%', height: `${v}px`, borderRadius: '1em', background: '#c8c8ce', margin: `${2 * v}px auto` })
  const appRow = element(sheet, { display: 'flex', justifyContent: 'space-around', padding: '1% 3%', textAlign: 'center' })
  for (const app of parts(ctx.params.apps, 4)) {
    const [icon, ...words] = app.split(' ')
    const tile = element(appRow, { width: '24%', paddingTop: `${2 * v}px` })
    if (words.length) label(tile, icon, { display: 'grid', width: `${16 * v}px`, height: `${16 * v}px`,
      fontSize: `${9 * v}px`, borderRadius: '50%', placeItems: 'center', background: '#e8e8ed', margin: '0 auto' })
    fittedLabel(tile, words.length ? words.join(' ') : icon, 4.3 * v, 22 * u, 2, { color: '#5a5a62', margin: `${2 * v}px auto 0` })
  }
  const rows = element(sheet, { padding: '0 5%', display: 'grid', gridAutoRows: `${10 * v}px`, gap: `${1.5 * v}px` })
  const actions = ['🔗 링크 복사', '📨 DM으로 보내기', '➕ 스토리에 추가'].map((text) =>
    label(rows, text, { background: 'white', borderRadius: `${3 * v}px`, fontSize: `${4.8 * v}px`, padding: '0 .9em',
      lineHeight: `${10 * v}px`, fontWeight: 740 }))
  const toast = pill(plane, '', { background: '#34d366', color: 'white', fontSize: `${width * .045}px`,
    maxWidth: `${size * .95}px`, display: 'flex', alignItems: 'center', gap: '.35em' })
  check(toast)
  fittedLabel(toast, ctx.params.text, width * .045, size * .83, 2)
  const at = ctx.duration * .55
  const room = faceBand(ctx, h + width * .075, above ? 'top' : 'bottom')
  return seekView(root, (t) => {
    const k = easeOutCubic(t / .4)
    const dock = ctx.occupied?.(t)?.length ? room(t) : { y: bottom - h / 2, scale: 1 }
    const edge = dock.y + h * dock.scale / 2
    const y = edge + h * dock.scale * (.5 - k)
    viewport.style.bottom = `${height - edge}px`
    centered(sheet, width / 2, y, dock.scale, 0, fade(t, ctx.duration, .001))
    const pressed = t < at ? 0 : 22 / 255 * (1 - clamp((t - at) / .4))
    actions[0].style.background = `color-mix(in srgb, black ${pressed * 100}%, white)`
    const q = back((t - at - .15) / .3)
    centered(toast, width / 2, y + (-h * .5 + v * 5) * dock.scale, dock.scale * (.7 + .3 * q), 0, clamp(q * 2) * fade(t, ctx.duration))
  })
}
