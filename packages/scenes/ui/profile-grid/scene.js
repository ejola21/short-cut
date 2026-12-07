import { back, easeInOut } from '../../_kit/ease.mjs'
import { clampUnit } from '../../_kit/grade-anim.mjs'
import { box, label, picture, fitLabel, pct, readyImages } from '../../_kit/effect-view.mjs'

export function create(host, ctx) {
  const { width, height } = ctx.size
  const background = box({ inset: '0', background: '#fff8ee5e', backdropFilter: 'blur(18px) saturate(1.25)' })
  host.append(background)
  const views = ctx.params.views.split('|')
  const gap = 33 / 2160
  const margin = 68 / 2160
  const w = (1 - 2 * margin - 2 * gap) / 3
  const h = w * width / height * 16 / 9
  const dy = gap * width / height
  const top = (1 - 3 * h - 2 * dy) / 2
  const rect = (slot) => ({ x: margin + (slot % 3) * (w + gap), y: top + Math.floor(slot / 3) * (h + dy) })
  const ready = []
  const count = (index, slot) => {
    const text = views[index % views.length]
    const column = slot % 3
    const row = Math.floor(slot / 3)
    const element = label(text, { left: column === 0 ? '30%' : '9%', bottom: row === 2 ? '56%' : '7%',
      maxWidth: column === 2 ? '60%' : '64%', textAlign: 'left', color: 'white', textShadow: '0 1px 3px black' })
    ready.push(fitLabel(element, text, width * w * 0.6, height * 0.06, 'Pretendard', width * 0.027))
    return element
  }
  const tiles = [1, 5, 7, 3, 2, 8, 6, 0].map((slot, index) => {
    const { x, y } = rect(slot)
    const tile = box({ left: pct(x), top: pct(y), width: pct(w), height: pct(h),
      borderRadius: `${width * 0.013}px`, overflow: 'hidden', background: '#242123' })
    const src = ctx.stills[index % ctx.stills.length]
    if (src) {
      const img = picture(src)
      if (!ctx.params.images) img.style.filter = `saturate(${0.87 + index % 3 * 0.22}) hue-rotate(${(index - 4) * 6}deg)`
      tile.append(img)
    }
    tile.append(count(index, slot))
    host.append(tile)
    return tile
  })
  const center = box({ borderRadius: `${width * 0.013}px`, boxSizing: 'border-box' })
  center.append(count(8, 4))
  host.append(center)
  const { x, y } = rect(4)
  return { ready: Promise.all([...ready, readyImages(host)]), seek(t) {
    const p = easeInOut(t / 0.45)
    const left = pct(x * p)
    const right = pct(1 - (1 - x - w) * p)
    const upper = pct(y * p)
    const lower = pct(1 - (1 - y - h) * p)
    background.style.clipPath = `polygon(evenodd, 0 0,100% 0,100% 100%,0 100%,0 0,${left} ${upper},
      ${left} ${lower},${right} ${lower},${right} ${upper},${left} ${upper})`
    Object.assign(center.style, { left, top: upper, width: pct(1 - (1 - w) * p), height: pct(1 - (1 - h) * p),
      opacity: String(clampUnit((p - 0.9) / 0.05)), border: `${Math.max(2, width * 0.004)}px solid #d97757` })
    tiles.forEach((tile, index) => {
      const alpha = clampUnit((t - 0.47 - index / 30) / 0.1)
      Object.assign(tile.style, { opacity: String(clampUnit(2 * alpha)), scale: String(0.82 + 0.18 * back(alpha)) })
    })
  } }
}
