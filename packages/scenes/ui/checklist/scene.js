import { back } from '../../_kit/ease.mjs'
import { placeByFace } from '../../_kit/face-anchor.mjs'
import { safeArea } from '../../_kit/safe-area.mjs'
import { card, faceBand } from '../../_kit/ui.mjs'
import { appendEmojiText } from '../../_kit/emoji/index.mjs'
import { tasks } from './tasks.mjs'

export function create(host, ctx) {
  if (ctx.params.look === 'tasks') return tasks(host, ctx)
  const list = card()
  const items = ctx.params.text.split('|').filter(Boolean).slice(0, 5)
  const ticks = ctx.params.ticks?.split('|').filter((tick) => tick.trim()).map(Number)
  const width = 0.5
  const height = (items.length + 1) * 0.0365 + 0.038
  const face = ctx.face(0)
  const position = placeByFace(face, { width, height, overlap: true })
  const center = (face?.cy ?? 0.4) - (face?.w ?? 0.2) * 1.4 * ctx.size.width / ctx.size.height
  const top = Math.max(safeArea.top, Math.min(1 - safeArea.bottom - height, center - height / 2))
  const fontSize = ctx.size.width * 0.026
  Object.assign(list.style, { position: 'absolute', left: `${position.x * 100}%`, top: `${top * 100}%`,
    width: `${width * 100}%`, padding: '1.1em 1.2em', borderRadius: '1.3em',
    font: `650 ${fontSize}px Pretendard`, wordBreak: 'keep-all' })
  const header = document.createElement('header')
  const title = document.createElement('strong')
  appendEmojiText(title, ctx.params.title)
  const titleLength = Math.max(1, ...ctx.params.title.split(/\s+/u).map((word) => [...word].length))
  if (titleLength > 12) title.style.fontSize = `${Math.min(fontSize, ctx.size.width * .31 / titleLength)}px`
  title.style.color = '#965b12'
  const count = document.createElement('span')
  count.style.color = '#595959'
  Object.assign(header.style, { display: 'flex', justifyContent: 'space-between', gap: '.5em' })
  header.append(title, count)
  list.append(header)
  const rows = items.map((text) => {
    const row = document.createElement('div')
    const check = document.createElement('span')
    const mark = document.createElement('span')
    Object.assign(mark.style, { width: '.48em', height: '.25em', borderLeft: '.12em solid white',
      borderBottom: '.12em solid white', transform: 'translateY(-.08em) rotate(-45deg)' })
    check.append(mark)
    const label = document.createElement('span')
    appendEmojiText(label, text)
    const longest = Math.max(1, ...text.split(/\s+/u).map((word) => [...word].length))
    if (longest > 13) label.style.fontSize = `${Math.min(fontSize, ctx.size.width * .35 / longest)}px`
    Object.assign(check.style, { border: '.09em solid #8d8d8d', borderRadius: '.22em', boxSizing: 'border-box',
      display: 'grid', placeItems: 'center', height: '1em', width: '1em', color: 'white' })
    Object.assign(row.style, { display: 'grid', gridTemplateColumns: '1em 1fr', alignItems: 'center',
      gap: '.45em', marginTop: '.7em' })
    row.append(check, label)
    list.append(row)
    return { row, check, label, mark }
  })
  host.append(list)
  const band = faceBand(ctx, height * ctx.size.height, 'top', 0, true)
  return { ready: Promise.all([...list.querySelectorAll('img')].map((img) => img.decode())), seek(t) {
    const reserved = ctx.occupied?.(t)?.length
    const spot = reserved ? band(t) : undefined
    list.style.top = spot ? `${(spot.y / ctx.size.height - height / 2) * 100}%` : `${top * 100}%`
    list.style.scale = String((spot?.scale ?? 1) * (0.8 + 0.2 * back(t / 0.3)))
    list.style.opacity = String(Math.min(1, t / 0.12, (ctx.duration - t) / 0.2))
    let done = 0
    for (const [index, { row, check, label, mark }] of rows.entries()) {
      const spokenAt = ticks?.[index]
      const timed = Number.isFinite(spokenAt)
      const complete = timed ? t + ctx.start + 1e-6 >= spokenAt : t >= ctx.duration * (index + 1) / (rows.length + 1)
      if (timed) row.style.visibility = complete ? 'visible' : 'hidden'
      if (complete) done++
      mark.hidden = !complete
      check.style.background = complete ? '#34c759' : 'transparent'
      label.style.textDecoration = complete ? 'line-through' : 'none'
    }
    count.textContent = `${done}/${rows.length}`
  } }
}
