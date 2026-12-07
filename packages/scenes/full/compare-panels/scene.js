import { easeOutCubic } from '../../_kit/ease.mjs'
import { centered, element, fittedLabel, frame, seekView } from '../../_kit/ui.mjs'
import { fitClearBox, headPixels, safeBounds } from '../../_kit/clear-box.mjs'

export function create(root, ctx) {
  const plane = frame(root, ctx)
  const safeText = frame(root, ctx, true)
  const { width, height } = ctx.size
  const band = Math.floor(height / 3)
  const safe = safeBounds(ctx.size)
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
    const caption = element(safeText, { textAlign: 'center', color: '#fff' })
    const copyStyle = { margin: 'auto', width: 'max-content',
      textShadow: '0 .05em .16em #000,0 0 .25em #000b' }
    const lines = examples.map((group) => fittedLabel(caption, (group[index] ?? '').replaceAll('\\n', '\n'), width * .058, width * .60, 2,
      { ...copyStyle, fontWeight: '800' }))
    const title = fittedLabel(caption, value, width * .055, width * .60, 1, { ...copyStyle, margin: '.12em auto 0', color: colors[index], whiteSpace: 'nowrap',
      fontFamily: '"Noto Serif KR", serif', fontStyle: 'italic', fontWeight: '900' })
    title.hidden = !value
    return { caption, lines, title, placement: undefined }
  })
  const view = seekView(root, (time) => {
    const active = Math.max(0, times.findLastIndex((start) => time >= start))
    const phase = easeOutCubic((time - (times[active] ?? 0)) / .25)
    for (const { caption, lines, placement } of panels) {
      if (!placement) continue
      lines.forEach((line, index) => { line.hidden = active !== index })
      const line = lines[active]
      line.style.opacity = String(phase)
      line.style.scale = String(.92 + .08 * phase)
      const { x, y, width: w, height: h, scale } = placement
      centered(caption, x + w / 2, y + h / 2, scale)
    }
  })
  return { ...view, ready: view.ready.then(() => {
    panels.forEach((panel, index) => {
      const { caption, lines, title } = panel
      const rowTop = index * band
      const rowBottom = index === 2 ? height : rowTop + band
      const head = headPixels(ctx.headGuards?.[index], ctx.size)
      const gap = Math.max(2, width * .008)
      const top = Math.max(rowTop + gap, safe.y)
      const bottom = Math.min(rowBottom - gap, safe.y + safe.height)
      const row = { ...safe, y: top, height: bottom - top }
      const below = head && Math.max(top, head.y + head.height)
      const limitCopy = (limit) => {
        for (const node of [...lines, title]) node.style.maxWidth = `${limit}px`
      }
      for (const line of lines) Object.assign(line.style, { width: 'min-content', maxWidth: 'none' })
      title.style.maxWidth = 'none'
      const minWidth = Math.max(title.offsetWidth, ...lines.map((line) => line.offsetWidth)) + 1
      for (const line of lines) line.style.width = 'max-content'
      let belowHead, clear
      // When a row has only a narrow gap at the side, wrap the copy before shrinking it.
      for (const fraction of [.60, .38, .26, .18, .12]) {
        const limit = Math.max(width * fraction, minWidth)
        limitCopy(limit)
        const w = Math.max(title.offsetWidth, ...lines.map((line) => line.offsetWidth)) + 2
        const titleHeight = title.offsetHeight + (title.hidden ? 0 : Number.parseFloat(getComputedStyle(title).marginTop))
        const h = titleHeight + Math.max(...lines.map((line) => line.offsetHeight)) + 2
        const preferred = { x: width * .42 - w / 2, y: rowTop + band * (index === 2 ? .25 : .68) - h / 2, width: w, height: h }
        const under = below !== undefined && below < bottom &&
          fitClearBox(preferred, { ...row, y: below, height: bottom - below }, [], .35)
        if (under && (!belowHead || under.scale > belowHead.scale)) belowHead = { ...under, limit, w }
        const anywhere = fitClearBox(preferred, row, head ? [head] : [], .28)
        if (anywhere && (!clear || anywhere.scale > clear.scale)) clear = { ...anywhere, limit, w }
        if (belowHead?.scale === 1 || (!head && clear?.scale === 1) || limit === minWidth) break
      }
      panel.placement = belowHead ?? clear
      caption.hidden = !panel.placement
      if (panel.placement) {
        limitCopy(panel.placement.limit)
        caption.style.width = `${panel.placement.w}px`
      }
    })
  }) }
}
