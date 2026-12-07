import { easeOutCubic } from '../../_kit/ease.mjs'
import { centered, clamp, element, frame, label, seekView } from '../../_kit/ui.mjs'
import { headPixels, safeBounds } from '../../_kit/clear-box.mjs'

function placeCopy({ caption, lines, title }, row, fallback, plane, head, preferredX, gap) {
  const nodes = [...lines, title]
  const maxWidth = (width) => {
    for (const node of nodes) node.style.maxWidth = `${width}px`
  }
  for (const node of nodes) node.style.width = 'min-content'
  const minWidth = Math.max(...nodes.map((node) => node.offsetWidth)) + 2 * gap
  for (const node of nodes) node.style.width = 'max-content'

  const right = row.x + row.width
  const bottom = row.y + row.height
  const measure = (area, strip = false) => {
    if (!strip && (area.width < minWidth || area.height <= 0)) return undefined
    const limit = area.width - 2 * gap
    maxWidth(limit)
    const titleHeight = title.hidden ? 0 : title.offsetHeight + Number.parseFloat(getComputedStyle(title).marginTop)
    const height = titleHeight + Math.max(...lines.map((line) => line.offsetHeight)) + 2 * gap
    if (!strip && height > area.height) return undefined
    const w = strip ? area.width : Math.min(area.width, Math.max(...nodes.map((node) => node.offsetWidth)) + 2 * gap)
    const h = Math.min(height, area.height)
    const x = clamp(preferredX - w / 2, area.x, area.x + area.width - w)
    return { x, y: area.y + area.height - h, w, h, limit, titleHeight, strip }
  }

  let placement
  if (!head || head.x >= right || head.x + head.width <= row.x || head.y >= bottom || head.y + head.height <= row.y) {
    placement = measure(row)
  } else {
    const below = Math.min(bottom, head.y + head.height)
    const left = Math.max(row.x, head.x)
    const beside = Math.min(right, head.x + head.width)
    const above = Math.max(row.y, head.y)
    placement = measure({ ...row, y: below, height: bottom - below })
    if (!placement) {
      const alternatives = [
        { ...row, width: left - row.x },
        { ...row, x: beside, width: right - beside },
        { ...row, height: above - row.y },
      ].sort((a, b) => b.width * b.height - a.width * a.height)
      for (const area of alternatives) {
        placement = measure(area)
        if (placement) break
      }
    }
  }
  const box = placement ?? measure(fallback, true)
  maxWidth(box.limit)
  Object.assign(caption.style, { width: `${box.w}px`, height: `${box.h}px`, padding: `${gap}px`,
    backgroundColor: box.strip ? '#0a0d13bd' : 'transparent' })
  if (box.strip) {
    plane.append(caption)
    const lineRoom = Math.max(0, box.h - box.titleHeight - 2 * gap)
    for (const line of lines) Object.assign(line.style, { maxHeight: `${lineRoom}px`, overflow: 'hidden' })
    title.style.overflow = 'hidden'
  }
  centered(caption, box.x + box.w / 2, box.y + box.h / 2)
}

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
    const caption = element(safeText, { textAlign: 'center', color: '#fff', boxSizing: 'border-box', overflow: 'hidden' })
    const copyStyle = { margin: '0 auto', width: 'max-content', lineHeight: '1.08', textOverflow: 'ellipsis',
      textShadow: '0 .05em .16em #000,0 0 .25em #000b' }
    const lines = examples.map((group) => label(caption, (group[index] ?? '').replaceAll('\\n', '\n'),
      { ...copyStyle, fontSize: `${40 * width / 1080}px`, fontWeight: '800' }))
    const title = label(caption, value, { ...copyStyle, fontSize: `${56 * width / 1080}px`, margin: '.12em auto 0', color: colors[index],
      fontFamily: '"Noto Serif KR", serif', fontStyle: 'italic', fontWeight: '900' })
    title.hidden = !value
    return { caption, lines, title }
  })
  const view = seekView(root, (time) => {
    const active = Math.max(0, times.findLastIndex((start) => time >= start))
    const phase = easeOutCubic((time - (times[active] ?? 0)) / .25)
    for (const { lines } of panels) {
      lines.forEach((line, index) => { line.hidden = active !== index })
      lines[active].style.opacity = String(phase)
    }
  })
  return { ...view, ready: view.ready.then(() => {
    panels.forEach((panel, index) => {
      const rowTop = index * band
      const rowBottom = index === 2 ? height : rowTop + band
      const head = headPixels(ctx.headGuards?.[index], ctx.size)
      const gap = Math.max(2, width * .008)
      const top = Math.max(rowTop + gap, safe.y)
      const bottom = Math.min(rowBottom - gap, safe.y + safe.height)
      const row = { ...safe, y: top, height: bottom - top }
      const fallback = { ...row, height: rowBottom - gap - top }
      placeCopy(panel, row, fallback, plane, head, width * .42, gap)
    })
  }) }
}
