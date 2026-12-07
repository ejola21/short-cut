import { appendEmojiText } from './emoji/index.mjs'
import { easeInOut } from './ease.mjs'
import { headBox } from './face-anchor.mjs'
import { safeArea } from './safe-area.mjs'

export function card() {
  const node = document.createElement('div')
  Object.assign(node.style, {
    boxSizing: 'border-box', borderRadius: '0.8em', padding: '0.65em',
    background: '#faf8f2ee', color: '#191a22', boxShadow: '0 .3em .7em #0004',
  })
  return node
}

export function statusBar(time = '9:41') {
  const bar = document.createElement('div')
  const clock = document.createElement('span')
  clock.textContent = time
  const battery = document.createElement('span')
  Object.assign(battery.style, { width: '1.2em', height: '.56em', outline: '1px solid currentColor',
    border: '2px solid transparent', background: 'currentColor', backgroundClip: 'content-box', borderRadius: '.12em' })
  Object.assign(bar.style, { display: 'flex', justifyContent: 'space-between', alignItems: 'center' })
  bar.append(clock, battery)
  return bar
}

export function button(label) {
  const node = document.createElement('span')
  node.textContent = label
  Object.assign(node.style, { display: 'inline-block', borderRadius: '999px', padding: '.3em .8em',
    color: 'white', background: '#2563eb', fontWeight: '700' })
  return node
}

export function cursorTap() {
  const node = document.createElement('div')
  Object.assign(node.style, { pointerEvents: 'none', width: '1em', height: '1em', background: '#fff',
    filter: 'drop-shadow(1px 1px 1px #111)', clipPath: 'polygon(0 0, 100% 55%, 56% 61%, 76% 93%, 58% 100%, 39% 68%, 15% 91%)' })
  return { node, seek(progress) {
    node.style.scale = String(1 - 0.24 * Math.sin(Math.PI * Math.max(0, Math.min(1, progress))))
  } }
}

export function element(parent, styles, text, tag = 'div') {
  const node = document.createElement(tag)
  Object.assign(node.style, styles)
  if (typeof text === 'string') appendEmojiText(node, text)
  parent.append(node)
  return node
}

export const clamp = (value, low = 0, high = 1) => Math.min(high, Math.max(low, value))
export const fade = (time, duration, enter = 0.1, exit = 0.2) => clamp(time / enter) * clamp((duration - time) / exit)
export const parts = (text, limit = 10) => text.split('|').filter(Boolean).slice(0, limit)

export function frame(root, ctx, safe = false) {
  const { width, height } = ctx.size
  return element(root, { position: 'absolute', inset: '0', overflow: 'hidden',
    font: `600 ${width * 0.036}px/1.12 Pretendard, sans-serif`, color: '#19191e',
    width: `${width}px`, height: `${height}px`,
    ...(safe && { clipPath: `inset(${safeArea.top * 100}% ${safeArea.right * 100}% ${safeArea.bottom * 100}% ${safeArea.left * 100}%)` }) })
}

export function label(parent, text, style = {}) {
  return element(parent, { minWidth: '0', wordBreak: 'keep-all', overflowWrap: 'normal', whiteSpace: 'pre-line', ...style }, text)
}

export function fittedLabel(parent, text, size, width, lines = 2, style = {}) {
  const units = (part) => [...part].reduce((length, char) => length + (/[^\x00-\x7f]/u.test(char) ? 1 : .75), 0)
  const longestWord = Math.max(1, ...text.split(/\s+/u).map(units))
  const paragraphs = text.split(/\r?\n/u)
  const longestLine = Math.max(...paragraphs.map(units))
  const availableLines = Math.max(1, Math.floor(lines / paragraphs.length))
  return label(parent, text, { fontSize: `${Math.min(size, width / Math.max(longestWord, longestLine / availableLines))}px`,
    maxWidth: `${width}px`, ...style })
}

export function seekView(root, seek) {
  const fonts = ['600 48px Pretendard', '700 48px Pretendard', '800 48px Pretendard', '900 48px Pretendard',
    '400 48px "Nanum Pen"', '400 48px "Black Han Sans"', '900 48px "Noto Serif KR"']
  return { ready: Promise.all([...fonts.map((font) => document.fonts.load(font, '한글 Aa')),
    ...[...root.querySelectorAll('img')].map((img) => img.decode())]), seek }
}

export function faceChip(parent, ctx, width, index = 0) {
  const style = { width: `${width}px`, height: `${width}px`, flex: 'none', borderRadius: '50%', objectFit: 'cover',
    background: 'linear-gradient(135deg,#f8a551,#d95187 60%,#7846c7)' }
  const url = ctx.stills?.[index]
  if (!url || url.includes('/_media/photos/')) return element(parent, style)
  const face = element(parent, style, undefined, 'img')
  face.src = url
  face.alt = ''
  return face
}

export function check(parent, color = 'currentColor') {
  return element(parent, { display: 'inline-block', width: '.53em', height: '.28em',
    borderLeft: `.12em solid ${color}`, borderBottom: `.12em solid ${color}`,
    transform: 'translateY(-.12em) rotate(-45deg)', verticalAlign: 'middle' })
}

export function centered(node, x, y, scale = 1, rotation = 0, alpha = 1) {
  Object.assign(node.style, { position: 'absolute', left: `${x}px`, top: `${y}px`,
    transform: `translate3d(-50%,-50%,0) rotate(${rotation}deg) scale(${scale})`, opacity: String(clamp(alpha)) })
}

export function facePixels(ctx, t) {
  const face = ctx.face(t)
  const { width: w, height: h } = ctx.size
  return { x: (face?.cx ?? 0.5) * w, y: (face?.cy ?? 0.41) * h, w: (face?.w ?? 0.22) * w }
}

export function faceSide(ctx, width, margin = 0.12) {
  const frameWidth = ctx.size.width
  const left = ctx.params.side ? ctx.params.side === 'left' : facePixels(ctx, 0).x > frameWidth / 2
  return left ? frameWidth * margin + width / 2 : frameWidth * (1 - margin) - width / 2
}

// Hold the chosen band even when the speaker moves between frames.
export function faceBand(ctx, height, prefer = 'bottom', minScale = 0.5, fixed = false) {
  const h = ctx.size.height
  const safeTop = h * safeArea.top
  const safeBottom = h * (1 - safeArea.bottom)
  const limits = (t) => {
    const face = facePixels(ctx, t)
    const head = fixed ? headBox(ctx.face(t)) : undefined
    const upper = head ? Math.min(face.y - 1.1 * face.w, h * head.y) : face.y - 1.1 * face.w
    return { top: clamp(upper, safeTop, safeBottom),
      bottom: clamp(face.y + 0.88 * face.w, safeTop, safeBottom) }
  }
  const first = limits(0)
  const room = { top: first.top - safeTop, bottom: safeBottom - first.bottom }
  let band = ctx.params.pos || prefer
  const largest = room.top >= room.bottom ? 'top' : 'bottom'
  if (band === 'auto' || (!fixed && room[band] < height * minScale)) band = largest
  return (t) => {
    if (band === 'center') return { y: h / 2, scale: 1 }
    const current = limits(t)
    const edge = current[band]
    const reserved = ctx.occupied?.(t) ?? []
    if (reserved.length || fixed) {
      const intervals = (zone) => reserved.reduce((remaining, box) => {
        const lo = box.y * h - h * .01
        const hi = (box.y + box.height) * h + h * .01
        return remaining.flatMap(([from, to]) => {
          if (to <= lo || from >= hi) return [[from, to]]
          return [[from, Math.min(to, lo)], [Math.max(from, hi), to]].filter(([a, b]) => b > a)
        })
      }, zone === 'top' ? [[safeTop, current.top]] : [[current.bottom, safeBottom]])
      const find = (zone) => intervals(zone).sort(([a, b], [c, d]) => (d - c) - (b - a))[0]
      const first = find(band)
      const next = !fixed && find(band === 'top' ? 'bottom' : 'top')
      const chosen = first && (!next || first[1] - first[0] >= height * minScale || first[1] - first[0] >= next[1] - next[0])
        ? first : next
      if (!chosen) return { y: safeTop, scale: 0 }
      const [lo, hi] = chosen
      const s = clamp((hi - lo) * .94 / height)
      const half = height * s / 2
      const above = hi <= current.top
      return { y: above ? Math.max(lo + half, hi - half - h * .012) : Math.min(hi - half, lo + half + h * .012), scale: s }
    }
    const available = band === 'top' ? edge - safeTop : safeBottom - edge
    const scale = clamp(available * 0.94 / height, Math.min(minScale, (safeBottom - safeTop) / height), 1)
    const half = height * scale / 2
    const y = band === 'top' ? edge - half - h * 0.012 : edge + half + h * 0.012
    return { y: clamp(y, safeTop + half, safeBottom - half), scale }
  }
}

export function softCard(parent, style = {}) {
  const node = card()
  Object.assign(node.style, { background: '#fffffff6', borderRadius: '.8em', ...style })
  parent.append(node)
  return node
}

export function pill(parent, text, style = {}) {
  return label(parent, text, { display: 'inline-block', boxSizing: 'border-box', borderRadius: '999px',
    textAlign: 'center', padding: '.42em .8em', background: '#fffffff6', color: '#19191e', boxShadow: '0 .2em .6em #0004', ...style })
}

export function tapPointer(parent, ctx) {
  const { node, seek } = cursorTap()
  const w = ctx.size.width
  const h = ctx.size.height
  node.style.fontSize = `${w * 0.06}px`
  parent.append(node)
  return (t, at, toX, toY) => {
    const k = easeInOut((t - 0.1) / Math.max(0.2, at - 0.15))
    const start = 1.02
    const d = w * 0.03
    centered(node, w * start * (1 - k) + toX * k + d, h * start * (1 - k) + toY * k + d,
      1, 0, clamp((t - 0.1) / 0.1) * (1 - clamp((t - at - 0.2) / 0.3)))
    seek((t - at) / 0.3)
  }
}
