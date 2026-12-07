import { easeOutCubic } from '../../_kit/ease.mjs'
import { centered, element, fittedLabel, frame, seekView } from '../../_kit/ui.mjs'

export function create(root, ctx) {
  const plane = frame(root, ctx)
  const safeText = frame(root, ctx, true)
  const { width, height } = ctx.size
  const band = height / 3
  const { text, ticks, topLabel, middleLabel, bottomLabel } = ctx.params
  const examples = text.split('||').map((set) => set.split('|'))
  const times = ticks ? ticks.split('|').slice(0, examples.length).map(Number)
    : examples.map((_, index) => ctx.duration * index / examples.length)
  const labels = [topLabel, middleLabel, bottomLabel]
  const colors = ['#5adc6e', '#ffd60a', '#ff4646']
  const panels = labels.map((value, index) => {
    const top = index * band
    if (index) element(plane, { position: 'absolute', top: `${top - height * .002}px`, left: '0', right: '0',
      height: `${height * .004}px`, background: '#ffffffe6' })
    const caption = element(safeText, { textAlign: 'center', width: `${width * .60}px`, color: '#fff' })
    const lines = examples.map((group) => fittedLabel(caption, (group[index] ?? '').replaceAll('\\n', '\n'), width * .058, width * .60, 2,
      { margin: 'auto', fontWeight: '800', textShadow: '0 .05em .16em #000,0 0 .25em #000b' }))
    const title = fittedLabel(caption, value, width * .055, width * .60, 1, { margin: '.12em auto 0', color: colors[index],
      fontFamily: '"Noto Serif KR", serif', fontStyle: 'italic', fontWeight: '900', textShadow: '0 .05em .16em #000,0 0 .25em #000b' })
    // Keep the lowest row's text above the controls covering the bottom fifth of a reel.
    return { caption, lines, title, y: top + band * (index === 2 ? .25 : .68) }
  })
  return seekView(root, (time) => {
    const active = Math.max(0, times.findLastIndex((start) => time >= start))
    const phase = easeOutCubic((time - (times[active] ?? 0)) / .25)
    for (const { caption, lines, title, y } of panels) {
      lines.forEach((line, index) => { line.hidden = active !== index })
      const line = lines[active]
      line.style.opacity = String(phase)
      line.style.scale = String(.92 + .08 * phase)
      title.hidden = !title.textContent
      centered(caption, width * .42, y)
    }
  })
}
