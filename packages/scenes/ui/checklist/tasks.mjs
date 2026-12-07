import { back, easeOutCubic } from '../../_kit/ease.mjs'
import { centered, check, element, faceBand, fade, fittedLabel, frame, label, parts, seekView, softCard } from '../../_kit/ui.mjs'
import { appendEmojiText } from '../../_kit/emoji/index.mjs'
import { canvasMeasure, fitText } from '../../_kit/text-fit.mjs'

export function tasks(root, ctx) {
  const plane = frame(root, ctx)
  const { width } = ctx.size
  const list = parts(ctx.params.text, 5)
  const ticks = ctx.params.ticks?.split('|').filter((tick) => tick.trim()).map(Number)
  const w = width * .76
  const rowHeight = width * .096
  const h = rowHeight * list.length + width * .131
  const panel = softCard(plane, { width: `${w}px`, height: `${h}px`, borderRadius: '1em',
    background: '#0e0d10ee', color: '#fff', padding: '0 .6em' })
  const header = element(panel, { height: `${width * .111}px`, display: 'flex', gap: '.35em', alignItems: 'center',
    borderBottom: '1px solid #ffffff30' })
  element(header, { background: '#d97757', width: '1em', height: '1em', flex: 'none',
    clipPath: 'polygon(45% 0,55% 0,55% 37%,81% 11%,89% 19%,63% 45%,100% 45%,100% 55%,63% 55%,89% 81%,81% 89%,55% 63%,55% 100%,45% 100%,45% 63%,19% 89%,11% 81%,37% 55%,0 55%,0 45%,37% 45%,11% 19%,19% 11%,45% 37%)' })
  fittedLabel(header, ctx.params.title, width * .039, w * .72, 2, { flex: 1, fontWeight: 740 })
  const count = label(header, '', { color: '#aaaab0', fontSize: '.72em' })
  const rows = list.map((value) => {
    const [text, meta = ''] = value.split('::', 2)
    const row = element(panel, { display: 'flex', alignItems: 'center', gap: '.45em', height: `${rowHeight}px` })
    const spin = element(row, { flex: 'none', width: '1em', height: '1em', borderRadius: '50%', boxSizing: 'border-box',
      border: '.1em solid #fff3', display: 'grid', placeItems: 'center' })
    const mark = check(spin, 'white')
    const task = fittedLabel(row, text, width * .037, w * .58, 2, { flex: 1 })
    const detail = element(row, { width: `${w * .25}px`, height: `${rowHeight}px`, flex: 'none' }, undefined, 'canvas')
    detail.width = Math.ceil(w * .25)
    detail.height = Math.ceil(rowHeight)
    const content = element(row, { display: 'none' })
    appendEmojiText(content, meta)
    return { row, spin, mark, task, detail, content }
  })
  const band = faceBand(ctx, h)
  const per = Math.max(.4, ctx.duration - .55) / Math.max(1, rows.length)
  return seekView(root, (t) => {
    let done = 0
    rows.forEach(({ row, spin, mark, task, detail, content }, i) => {
      const followed = Number.isFinite(ticks?.[i])
      const elapsed = followed ? t + ctx.start - ticks[i] : t - (.3 + per * i)
      if (followed) row.style.visibility = elapsed >= 0 ? 'visible' : 'hidden'
      const on = elapsed >= per
      const active = elapsed >= 0 && !on
      if (on) done++
      spin.style.background = on ? '#34c759' : 'transparent'
      spin.style.borderColor = active ? '#d97757 #fff3 #fff3 #fff3' : on ? '#34c759' : '#fff3'
      spin.style.rotate = active ? `${t * 540}deg` : '0deg'
      spin.style.scale = on ? String(.6 + .4 * back((elapsed - per) / .25)) : '1'
      spin.style.transform = 'translateZ(0)'
      mark.style.display = on ? 'block' : 'none'
      task.style.opacity = elapsed < 0 ? '.45' : '1'
      const g = detail.getContext('2d')
      g.clearRect(0, 0, detail.width, detail.height)
      const icons = [...content.querySelectorAll('img')]
      const padding = icons.length * width * .026
      const layout = fitText(content.textContent, { width: Math.max(1, detail.width - padding), height: detail.height * .9 },
        canvasMeasure(g, 'Pretendard', 600), { min: .1, max: width * .026 })
      g.font = `600 ${layout.size}px Pretendard`
      g.textAlign = 'right'
      g.textBaseline = 'middle'
      g.fillStyle = on ? '#34c759' : '#aaaab0'
      layout.lines.forEach((line, index) => g.fillText(line, detail.width, detail.height / 2 +
        (index - (layout.lines.length - 1) / 2) * layout.size * 1.2))
      icons.forEach((icon, index) => g.drawImage(icon, index * layout.size, (detail.height - layout.size) / 2, layout.size, layout.size))
    })
    count.textContent = `${done}/${rows.length}`
    const { y, scale } = band(t)
    centered(panel, width / 2, Math.min(ctx.size.height * .80 - h * scale / 2, y + (1 - easeOutCubic(t / .35)) * ctx.size.height * .12),
      scale, 0, fade(t, ctx.duration, .12))
  })
}
