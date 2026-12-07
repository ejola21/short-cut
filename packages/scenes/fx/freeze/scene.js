import { back, easeOutCubic } from '../../_kit/ease.mjs'
import { ramp } from "../../_kit/grade-anim.mjs"
import { label, picture, fitLabel, pct, readyImages } from "../../_kit/effect-view.mjs"
import { safeArea } from '../../_kit/safe-area.mjs'
import { appendEmojiText } from '../../_kit/emoji/index.mjs'

export function create(host, ctx) {
  if (ctx.params.style === "title") return freezeTitle(host, ctx)
  const image = document.createElement('img')
  const ready = ctx.stills?.[0] ? (image.src = ctx.stills[0], image.decode()) : Promise.resolve()
  image.alt = ''
  Object.assign(image.style, { position: 'absolute', inset: '0', width: '100%', height: '100%', objectFit: 'cover',
    filter: 'saturate(.92)' })
  if (ctx.stills?.[0]) host.append(image)
  const face = ctx.face(0)
  const x = (face?.cx ?? 0.5) * 1080
  const y = (face?.cy ?? 0.42) * 1920
  const labelY = Math.max(270, Math.min(710, y - (face?.w ?? 0.2) * 2376))
  const targetX = Math.max(82, Math.min(910, x + (face?.w ?? 0.2) * 594))
  const targetY = Math.max(205, Math.min(1450, y))
  const svg = document.createElementNS("http://www.w3.org/2000/svg", 'svg')
  svg.setAttribute('viewBox', '0 0 1080 1920')
  Object.assign(svg.style, { position: 'absolute', inset: '0', width: '100%', height: '100%', overflow: 'visible' })
  const path = document.createElementNS("http://www.w3.org/2000/svg", 'path')
  path.setAttribute('d', `M723 ${labelY + 61} Q${Math.min(935, targetX + 105)} ${targetY + 12} ${targetX} ${targetY}`)
  path.setAttribute('pathLength', '1')
  const tip = document.createElementNS("http://www.w3.org/2000/svg", 'path')
  tip.setAttribute('d', `M${targetX + 34} ${targetY - 21} L${targetX} ${targetY} l28 28`)
  svg.append(path, tip)
  svg.setAttribute('fill', 'none')
  svg.setAttribute('stroke', '#ffd85b')
  svg.setAttribute('stroke-width', '8')
  svg.setAttribute('stroke-linecap', 'round')
  svg.setAttribute('stroke-linejoin', 'round')
  path.style.strokeDasharray = '1'
  const label = document.createElement('div')
  appendEmojiText(label, ctx.params.text)
  Object.assign(label.style, { position: 'absolute', left: '52%', width: '35%', top: `${labelY / 19.2}%`,
    color: '#ffd85b', font: `400 ${ctx.size.width * 0.105}px "Nanum Pen"`, rotate: '-6deg',
    textAlign: 'center', textShadow: '0 .04em .12em #000', wordBreak: 'keep-all', whiteSpace: 'pre-line' })
  const badge = document.createElement('div')
  Object.assign(badge.style, { position: 'absolute', left: '6%', top: '8%', width: '10%', aspectRatio: '1',
    borderRadius: '15%', background: '#0009', display: 'grid', placeItems: 'center' })
  const bars = document.createElement('div')
  Object.assign(bars.style, { width: '18%', height: '50%', background: 'white', boxShadow: `${ctx.size.width * 0.035}px 0 white`,
    translate: '-95% 0' })
  badge.append(bars)
  host.append(svg, label, badge)
  const preferredSize = ctx.size.width * 0.105
  const loaded = Promise.all([ready,
    fitLabel(label, ctx.params.text, ctx.size.width * 0.35, ctx.size.height * 0.12, 'Nanum Pen', preferredSize, 400)
      .then(() => {
        if (!/\s/u.test(ctx.params.text) && Number.parseFloat(label.style.fontSize) >= preferredSize - 0.1) {
          label.style.lineHeight = 'normal'
        }
      }),
    ...[...label.querySelectorAll('img')].map((img) => img.decode())])
  return { ready: loaded, seek(t) {
    const scale = 1 + 0.06 * easeOutCubic(t / ctx.duration)
    const shiftX = Math.max(1 - scale, Math.min(0, 0.5 - x * scale / 1080))
    const shiftY = Math.max(1 - scale, Math.min(0, 0.4 - y * scale / 1920))
    image.style.transformOrigin = '0 0'
    image.style.transform = `translate(${shiftX * 100}%, ${shiftY * 100}%) scale(${scale})`
    const p = easeOutCubic((t - 0.15) / 0.4)
    path.style.strokeDashoffset = String(1 - p)
    tip.style.opacity = p < 0.99 ? '0' : '1'
    label.style.opacity = String(Math.min(1, t / 0.1))
  } }
}

function freezeTitle(host, ctx) {
  const { width, height } = ctx.size
  if (ctx.params.part === 'title') {
    const { text, color } = ctx.params
    const available = 1 - safeArea.left - safeArea.right
    const title = label(text, { left: ctx.layout ? '0' : pct(safeArea.left), top: '50%', translate: '0 -50%',
      width: ctx.layout ? '100%' : pct(available),
      textAlign: 'center', color, rotate: '-3deg', textShadow: '0 .055em .11em #000c' })
    host.append(title)
    return { ready: Promise.all([readyImages(host),
      fitLabel(title, text, width * (ctx.layout?.width ?? available) * 0.94, height * (ctx.layout?.height ?? 0.15) * 0.85,
        ctx.userFontFamilies?.giants ?? 'Black Han Sans', width * 0.13, 400, 1.1,
        ctx.userFontFamilies?.giants ? 'Black Han Sans' : undefined)]), seek(t) {
      title.style.scale = String(0.8 + 0.2 * back(t / 0.3))
      title.style.opacity = String(ramp(t, ctx.duration, 0.15, 0.2))
    } }
  }
  const still = picture(ctx.stills?.[0], { position: "absolute", inset: "0" })
  if (still.src) host.append(still)
  return { ready: readyImages(host), seek(t) {
    const k = ramp(t, ctx.duration, 0.15, 0.2)
    still.style.filter = `grayscale(${0.8 * k})`
    still.style.scale = String(1 + 0.05 * easeOutCubic(t / ctx.duration))
  } }
}
