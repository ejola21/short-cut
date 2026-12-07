import { back, easeOutCubic } from '../../_kit/ease.mjs'
import { centered, clamp, element, faceBand, facePixels, fade, fittedLabel, frame, label, parts, seekView, softCard } from '../../_kit/ui.mjs'

export function create(root, ctx) {
  const plane = frame(root, ctx)
  const { width, height } = ctx.size
  const { title, item, others } = ctx.params
  const w = width * .66
  const rowHeight = width * .082
  const pad = width * .015
  const h = rowHeight * 6 + pad * 7
  const board = softCard(plane, { display: 'grid', gridTemplateColumns: `${rowHeight}px 1fr`, gridAutoRows: `${rowHeight}px`,
    width: `${w}px`, height: `${h}px`, padding: `${pad}px`, gap: `${pad}px`,
    background: '#16161af0', borderRadius: `${width * .025}px` })
  const choices = parts(others, 4)
  const colors = ['#ff7f7f', '#ffbf7f', '#ffdf7f', '#bfff7f', '#7fbfff', '#bf7fff']
  ;[...'SABCDF'].forEach((tier, i) => {
    label(board, tier, { display: 'grid', placeItems: 'center', color: '#141416', background: colors[i], borderRadius: '.22em', fontSize: `${rowHeight * .5}px` })
    const row = element(board, { background: '#28282e', borderRadius: '.28em', display: 'flex', alignItems: 'center', padding: '0 .4em' })
    if (choices[i - 2]) fittedLabel(row, choices[i - 2], rowHeight * .3, w * .72, 2,
      { padding: '.2em .45em', background: '#4e4e56', borderRadius: '.34em', color: '#e1e1e6' })
  })
  const titleNode = fittedLabel(plane, title, width * .089, width * .72, 2, { color: '#ffd60a', fontFamily: 'Noto Serif KR',
    fontWeight: 800, textAlign: 'center', textShadow: '0 .12em .19em #0009' })
  const lead = fittedLabel(plane, item, rowHeight * .36, rowHeight * 2.35, 2, { width: `${rowHeight * 2.6}px`, height: `${rowHeight * .8}px`,
    display: 'grid', placeItems: 'center', background: '#d97757', color: '#fff', borderRadius: '.36em', textAlign: 'center', boxShadow: '0 .1em .4em #0005' })
  const band = faceBand(ctx, h)
  const headroom = faceBand(ctx, width * .19, 'top', 0, true)
  return seekView(root, (t) => {
    const face = facePixels(ctx, t)
    const { y, scale } = band(t)
    const k = back(t / .35)
    const cy = clamp(y + (1 - k) * height * .15, height * .08 + h * scale / 2, height * .8 - h * scale / 2)
    centered(board, width / 2, cy, scale, 0, fade(t, ctx.duration, .12))
    const head = headroom(t)
    centered(titleNode, width / 2, head.y, head.scale * (.9 + .1 * easeOutCubic(t / .3)),
      0, fade(t, ctx.duration, .15))
    const q = back((t - .45) / .4)
    const x0 = width * .74
    const ex = width / 2 + (-w / 2 + pad * 3 + rowHeight * 2.3) * scale
    const sy = face.y + face.w * .4
    const ey = cy + (-h / 2 + pad + rowHeight / 2) * scale
    centered(lead, x0 + (ex - x0) * q, sy + (ey - sy) * q, (1.25 - .25 * clamp(q)) * scale, -18 * (1 - clamp(q)),
      fade(t - .4, ctx.duration - .4))
  })
}
