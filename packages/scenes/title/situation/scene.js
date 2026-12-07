import { easeOutCubic } from '../../_kit/ease.mjs'
import { art, blue, element, fade, lines, scene } from '../../_kit/reel-text.mjs'
import { originalFont } from '../../_kit/user-fonts.mjs'

export function create(root, ctx) {
  const { text, sub, items, ticks, size = 0.11, color = blue } = ctx.params
  const title = art(root, ctx, { height: 365, y: 0.20, side: 'above' })
  const label = title.text(sub, { x: 0.15, width: 0.7, y: 0.03, height: 0.2, size: 48, shadow: false,
    family: originalFont(ctx, 'title.situation', 'sub') })
  if (sub) Object.assign(label.firstElementChild.style, { background: color, borderRadius: '1.5em', padding: '0.02em 0.1em' })
  title.text(text, { x: 0.03, width: 0.94, y: 0.24, height: 0.49, size: size * 1080, mark: '#FF9624',
    family: originalFont(ctx, 'title.situation', 'text') })
  const choices = lines(items)
  const marks = lines(ticks).map(Number).filter(Number.isFinite)
  const times = choices.map((_, i) => marks.length ? marks[i] ?? Infinity : i * ctx.duration / choices.length)
  const mask = element(title.stage, { position: 'absolute', inset: '74% 0 0', overflow: 'hidden' })
  const rows = choices.map((item) => {
    const row = title.text(`– ${item} –`, { x: 0.03, width: 0.94, height: 0.23, size: 56, parent: mask })
    row.style.height = '100%'
    return row
  })
  return scene((t) => {
    const index = times.findLastIndex((time) => t >= time)
    const progress = easeOutCubic((t - (times[index] ?? Infinity)) / 0.3)
    rows.forEach((row, i) => {
      row.style.opacity = String(i === index ? progress : index >= 0 && i === index - 1 ? 1 - progress : 0)
      row.style.transform = `translateY(${i === index ? (1 - progress) * 80 : -progress * 80}%)`
    })
    title.stage.style.opacity = String(fade(ctx, t, 0.1))
  })
}
