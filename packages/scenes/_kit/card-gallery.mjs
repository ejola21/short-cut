// Card frames and palettes from ReelyCut 0.2.7, used with permission.
import { canvasMeasure, fitText } from './text-fit.mjs'
import { emphasisRuns } from './emphasis.mjs'

export const palettes = {
  K_Y: ['#111111', '#FFFFFF', '#FFE14D', '#A8A8A8', '#1E1E1E'],
  K_R: ['#111111', '#FFFFFF', '#FF3B30', '#A8A8A8', '#1E1E1E'],
  K_G: ['#111111', '#FFFFFF', '#5CFF7A', '#A8A8A8', '#1E1E1E'],
  K_C: ['#111111', '#FFFFFF', '#3EE6FF', '#A8A8A8', '#1E1E1E'],
  W_K: ['#FFFFFF', '#111111', '#FFE14D', '#6B6B6B', '#F3F3F3'],
  W_R: ['#FFFFFF', '#111111', '#E8322D', '#6B6B6B', '#F6F6F6'],
  W_B: ['#FFFFFF', '#111111', '#1E6BFF', '#6B6B6B', '#F2F5FB'],
  W_O: ['#FFFFFF', '#111111', '#FF7A1A', '#6B6B6B', '#FFF5EC'],
  CR_B: ['#F5F0E6', '#2B2118', '#8E2B2B', '#7A6F62', '#FFFFFF'],
  NV_Y: ['#0B1E3A', '#FFFFFF', '#FFD34D', '#A9B6CC', '#15294A'],
  PP: ['#1A0B2E', '#FFFFFF', '#FF6FD8', '#B8A6CC', '#2A1548'],
  PK: ['#FFE4EC', '#2B1A22', '#FF3E8A', '#8A6A78', '#FFFFFF'],
  MT: ['#E3F6EF', '#12302A', '#13A96B', '#5E7F75', '#FFFFFF'],
  SB: ['#E6F0FF', '#0E1F3F', '#1E6BFF', '#5B6E8C', '#FFFFFF'],
  LV: ['#EFE7FF', '#231A3A', '#7A3DFF', '#6E6388', '#FFFFFF'],
  KK: ['#B2C7D9', '#111111', '#FEE500', '#4B5B6B', '#FFFFFF'],
  GR: ['#F2F2F2', '#111111', '#111111', '#767676', '#FFFFFF'],
  RD: ['#E8322D', '#FFFFFF', '#FFE14D', '#FFD2D0', '#C9241F'],
  BL: ['#1E6BFF', '#FFFFFF', '#FFE14D', '#CCDDFF', '#1657D6'],
  GN: ['#0F3D2E', '#F5F0E6', '#E8C547', '#9FB8AE', '#164A39'],
}

export const layouts = {
  photo_full: { panel: 'scrim', marker: 'none' },
  black_bold: { size: 108 },
  white_clean: { title: 'black', highlight: 'box', photo: true },
  notion_doc: { panel: 'doc', title: 'bold', marker: 'check' },
  chat_bubble: { panel: 'chat', marker: 'none' },
  news_paper: { panel: 'paper', title: 'serif', marker: 'none', highlight: 'underline' },
  pastel_card: { panel: 'card', marker: 'dot' },
  vs_split: {},
  quiz_board: { panel: 'board', marker: 'none' },
  rank_list: { size: 100, photo: true },
  phone_mock: { panel: 'phone', photo: true },
  sticky_note: { panel: 'note', body: 'pen' },
  grid_photo: { panel: 'grid', photo: true },
  magazine: { panel: 'mag', title: 'serif', marker: 'none', highlight: 'underline', photo: true },
  neon_dark: { panel: 'neon' },
  checklist: { marker: 'check' },
  before_after: {},
  quote_card: { title: 'serif', marker: 'none' },
  comment_screen: { panel: 'comment', title: 'bold', marker: 'none' },
  poll_bar: {},
  map_pin: { panel: 'map', marker: 'dot' },
  timeline: {},
  table_compare: {},
  handwrite: { panel: 'lined', title: 'pen', body: 'pen', size: 136 },
  bento: { panel: 'bento', marker: 'none', photo: true },
  poster_retro: { panel: 'retro', body: 'dohyeon', size: 104 },
}

const fonts = {
  display: ['"Black Han Sans", Pretendard, sans-serif', 400],
  black: ['Pretendard, sans-serif', 900],
  bold: ['Pretendard, sans-serif', 800],
  body: ['Pretendard, sans-serif', 600],
  serif: ['"Noto Serif KR", Pretendard, serif', 900],
  pen: ['"Nanum Pen", Pretendard, cursive', 400],
  dohyeon: ['"Do Hyeon", Pretendard, sans-serif', 400],
}
const frames = {
  card: [104, 250, 976, 1120], note: [96, 270, 1008, 1110], doc: [72, 180, 1008, 1200],
  chat: [72, 210, 1008, 1210], paper: [72, 180, 1008, 1200], board: [72, 230, 1008, 1200],
  mag: [72, 180, 1008, 1200], lined: [162, 230, 1008, 1190], retro: [112, 150, 968, 1190],
  comment: [72, 180, 1008, 1200], scrim: [72, 608, 1008, 1200],
}
const chromeTops = { doc: 118, board: 190, paper: 150, mag: 130, note: 120, card: 108, retro: 86 }
const rgba = (color, opacity) => `rgb(${channels(color).join(' ')} / ${opacity})`
const channels = (hex) => hex.slice(1, 7).match(/../gu).map((part) => parseInt(part, 16))
const mix = (a, b, amount) => '#' + channels(a).map((c, index) =>
  Math.round(c * (1 - amount) + channels(b)[index] * amount).toString(16).padStart(2, '0')).join('')
const luminance = (color) => channels(color).reduce((result, channel, i) => {
  const c = channel / 255
  return result + [0.2126, 0.7152, 0.0722][i] * (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4)
}, 0)
function contrast(a, b) {
  const samples = [luminance(a), luminance(b)]
  return (Math.max(...samples) + 0.05) / (Math.min(...samples) + 0.05)
}
export const onColor = (base) => contrast('#000000', base) > contrast('#FFFFFF', base) ? '#000000' : '#FFFFFF'
export function readable(ink, base) {
  if (contrast(ink, base) >= 4.5) return ink
  const target = onColor(base)
  for (let step = 1; step < 10; step++) {
    const candidate = mix(ink, target, step / 10)
    if (contrast(candidate, base) >= 4.5) return candidate
  }
  return target
}

function asset(key) {
  if (!/^(?:photos\/(?:001|014|027|041|058|073|before|after)|broll\/(?:001|014|027|041|058))$/u.test(key ?? '')) return undefined
  return `/scenes/_media/${key}.jpg`
}

const photoFocus = {
  'photos/001': [0.52, 0.43], 'photos/014': [0.53, 0.54], 'photos/027': [0.46, 0.40],
  'photos/041': [0.52, 0.56], 'photos/058': [0.53, 0.48], 'photos/073': [0.54, 0.59],
  'photos/after': [0.53, 0.62], 'photos/before': [0.53, 0.62], 'broll/001': [0.47, 0.67],
  'broll/014': [0.52, 0.31], 'broll/027': [0.45, 0.34], 'broll/041': [0.48, 0.33],
  'broll/058': [0.52, 0.47],
}

function cropPosition(image, width, height, [x, y]) {
  const scale = Math.max(width / image.naturalWidth, height / image.naturalHeight)
  const position = (size, frame, focus) => size > frame
    ? Math.max(0, Math.min(100, 100 * (size * focus - frame / 2) / (size - frame))) : 50
  return `${position(image.naturalWidth * scale, width, x)}% ${position(image.naturalHeight * scale, height, y)}%`
}

function place(parent, x, y, width, height, style = {}) {
  const node = document.createElement('div')
  Object.assign(node.style, { position: 'absolute', left: x + 'px', top: y + 'px', width: width + 'px', height: height + 'px', ...style })
  parent.append(node)
  return node
}

function splitRuns(value) {
  let plain = ''
  const accents = []
  for (const run of emphasisRuns(String(value ?? ''))) {
    plain += run.text
    for (let index = 0; index < run.text.length; index++) accents.push(run.accent)
  }
  return { plain, accents }
}

export function createGalleryCard(root, { params, cardGallery }, kind) {
  const config = cardGallery ?? {}
  const layout = layouts[config.layout] ?? {}
  const panel = layout.panel
  const [x, top, right, bottom] = frames[panel] ?? [72, 150, 1008, 1200]
  const width = right - x
  const height = bottom - top
  const theme = getComputedStyle(root)
  const token = (id, fallback) => theme.getPropertyValue('--sc-' + id).trim() || fallback
  const [bg, ink, accent, sub, surface] = palettes[config.palette] ??
    [token('surface', '#FFFFFF'), token('text', '#111111'), token('accent', '#146044'), token('text', '#111111'), token('surface', '#FFFFFF')]
  const screen = place(root, 0, 0, 1080, 1350, { background: bg, overflow: 'hidden' })
  const scratch = document.createElement('canvas').getContext('2d')
  const warnings = []
  const dark = luminance(bg) < 0.35
  const isDarkPanel = panel === 'scrim' || panel === 'neon'
  const actualBase = panel === 'card' ? surface : panel === 'note' ? (dark ? surface : '#FFF0A8')
    : panel === 'lined' && !dark ? '#FFFDF5' : bg
  const bodyInk = isDarkPanel ? '#FFFFFF' : readable(ink, actualBase)
  const muted = isDarkPanel ? '#EEEEEE' : readable(sub, actualBase)
  const highlight = readable(accent, isDarkPanel ? '#454545' : actualBase)
  const titleFont = layout.title ?? 'display'
  const bodyFont = layout.body ?? 'body'
  const images = new Map()
  const backgroundImage = panel === 'scrim' ? (params.image ?? config.coverImage) : undefined
  const imageKeys = [backgroundImage ?? params.image, params.imageBefore, params.imageAfter,
    ...(panel === 'scrim' ? [] : params.gridImages ?? [])]
  const ready = Promise.all([
    ...Object.values(fonts).map(([family, weight]) => document.fonts.load(`${weight} 50px ${family}`, '한글 Aa “')),
    ...imageKeys.filter((key) => asset(key)).map((key) => {
      const image = new Image()
      image.alt = ''
      Object.assign(image.style, { display: 'block', width: '100%', height: '100%', objectFit: 'cover' })
      image.src = asset(key)
      if (!images.has(key)) images.set(key, [])
      images.get(key).push(image)
      return image.decode()
    }),
  ])

  function seek() {
    warnings.length = 0
    screen.replaceChildren()
    const imagePositions = new Map()
    let layer = screen
    let used = 0
    const box = (left, y, w, h, fill, radius = 0, style) => {
      used = Math.max(used, y + h)
      return place(layer, left, y, w, h, { background: fill, borderRadius: radius + 'px', ...style })
    }
    const ellipse = (left, y, size, fill, style) => box(left, y, size, size, fill, size, style)
    const line = (left, y, w, h = 3, fill = accent) => box(left, y, w, h, fill)
    function photo(left, y, w, h, key, radius = 24) {
      const position = imagePositions.get(key) ?? 0
      const image = images.get(key)?.[position]
      if (image) {
        imagePositions.set(key, position + 1)
        image.style.objectPosition = cropPosition(image, w, h, photoFocus[key])
        box(left, y, w, h, bg, radius, { overflow: 'hidden' }).append(image)
        return
      }
      box(left, y, w, h, surface, radius)
    }
    function text(value, left, y, w, limit, options = {}) {
      if (value === '' || value == null) return y
      const { size = 46, font = bodyFont, color = bodyInk, align = 'left', lh: requestedHeight = 1.22, mode = layout.highlight,
        background, emphasis = highlight, stroke } = options
      const { plain, accents } = splitRuns(value)
      const [family, weight] = fonts[font]
      scratch.font = `${weight} 100px ${family}`
      const { fontBoundingBoxAscent, fontBoundingBoxDescent } = scratch.measureText(plain)
      const lh = Math.max(requestedHeight, (fontBoundingBoxAscent + fontBoundingBoxDescent + 3) / 100)
      const measure = canvasMeasure(scratch, family, weight)
      const bounds = { width: w * 0.945 - 4, height: limit }
      const fitOptions = { min: Math.min(18, size), max: size, lineHeight: lh }
      let result = fitText(plain, bounds, measure, fitOptions)
      if (!result.fits) {
        warnings.push('긴 글자가 상자에 맞도록 최소 크기보다 작게 줄였어요.')
        result = fitText(plain, bounds, measure, { ...fitOptions, min: 1 })
      }
      const h = result.lines.length * result.size * lh
      const element = box(left, y, w, h, background, 0, {
        color, textAlign: align, font: `${weight} ${result.size}px/${lh} ${family}`, whiteSpace: 'pre', overflow: 'hidden',
        ...(stroke && { webkitTextStroke: '3px #111111', paintOrder: 'stroke fill' }),
      })
      element.dataset.cardText = ''
      let offset = 0
      for (const value of result.lines) {
        const row = document.createElement('div')
        const start = plain.indexOf(value, offset)
        for (let index = 0; index < value.length;) {
          const emphasized = accents[start + index]
          let end = index + 1
          while (end < value.length && accents[start + end] === emphasized) end++
          const span = document.createElement('span')
          if (emphasized) {
            span.style.color = mode === 'box' ? onColor(accent) : emphasis
            if (mode === 'box') span.style.backgroundColor = accent
            if (mode === 'underline') Object.assign(span.style, { textDecoration: 'underline', textDecorationColor: accent })
          }
          span.textContent = value.slice(index, end)
          row.append(span)
          index = end
        }
        offset = start + value.length
        element.append(row)
      }
      return y + h
    }
    function pill(value, left, y, maxWidth, fill = accent, color = onColor(fill), size = 28) {
      if (!value) return y
      const [family, weight] = fonts.bold
      const w = Math.min(maxWidth, Math.ceil(canvasMeasure(scratch, family, weight)(splitRuns(value).plain, size)) + 40)
      const h = size * 1.75
      box(left, y, w, h, fill, h)
      text(value, left + 12, y + size * 0.23, w - 24, h - size * 0.32, { size, font: 'bold', color, align: 'center', mode: null, emphasis: color })
      return y + h
    }
    function title(value, y, size = 80, limit = 240) {
      return text(value, x, y, width, limit, { size, font: titleFont, lh: 1.15, stroke: panel === 'scrim' })
    }
    function check(left, y, size = 40) {
      box(left, y, size, size, 'transparent', 9, { border: '4px solid ' + accent, boxSizing: 'border-box' })
      box(left + size * 0.3, y + size * 0.19, size * 0.3, size * 0.49, 'transparent', 0,
        { borderRight: '5px solid ' + readable(accent, actualBase), borderBottom: '5px solid ' + readable(accent, actualBase), transform: 'rotate(40deg)' })
    }
    function marker(left, y, type = layout.marker ?? 'dash') {
      if (type === 'check') { check(left, y + 5); return 64 }
      if (type === 'dot') { ellipse(left, y + 22, 16, accent); return 40 }
      if (type === 'dash') { line(left, y + 26, 22, 6); return 44 }
      return 0
    }
    function background() {
      switch (panel) {
        case 'scrim':
          if (backgroundImage) photo(0, 0, 1080, 1350, backgroundImage, 0)
          box(0, 0, 1080, 1350, 'linear-gradient(#000A 0% 10%, transparent 24% 30%, #000A 45%, #000E 94%, #111)')
          break
        case 'neon':
          box(0, 0, 1080, 1350, `linear-gradient(${mix(bg, accent, 0.25)}, ${mix(bg, '#000000', 0.4)})`)
          break
        case 'card': box(56, 190, 968, 990, surface, 48); break
        case 'doc':
          box(0, 0, 1080, 125, surface)
          box(72, 83, 32, 32, muted, 6)
          text('영어 표현 / 모아보기', 124, 83, 780, 40, { size: 26, color: readable(sub, surface) })
          break
        case 'chat':
          box(0, 0, 1080, 150, surface)
          text('대화', 84, 88, 912, 50, { size: 38, align: 'center', color: readable(ink, surface), font: 'bold' })
          break
        case 'paper':
          box(0, 0, 1080, 1350, dark ? bg : mix(bg, '#F3EFE6', 0.6))
          line(72, 57, 936, 4, bodyInk)
          line(72, 65, 936, 2, bodyInk)
          text('오늘의 영어 소식', 72, 82, 700, 49, { size: 37, font: 'serif' })
          line(72, 132, 936, 2, bodyInk)
          line(72, 1240, 936, 2, bodyInk)
          break
        case 'mag':
          line(72, 71, 936, 4)
          text('영어 표현 모음', 72, 84, 700, 40, { size: 26, font: 'serif', color: muted })
          line(72, 1249, 936, 2)
          break
        case 'board':
          box(0, 0, 1080, 170, accent)
          text('표현 퀴즈', 72, 85, 936, 70, { size: 54, font: 'display', color: onColor(accent) })
          break
        case 'note':
          box(52, 190, 996, 990, actualBase, 0, { transform: 'rotate(1.6deg)', boxShadow: '10px 16px 38px #0004' })
          box(48, 190, 996, 55, dark ? mix(surface, accent, 0.3) : '#F7DD6E', 0, { transform: 'rotate(1.6deg)' })
          box(470, 150, 140, 40, rgba(accent, 0.8), 8)
          break
        case 'lined':
          box(0, 0, 1080, 1350, actualBase)
          for (let y = 230; y < 1220; y += 76) line(72, y, 936, 2, mix(bg, sub, 0.35))
          line(132, 150, 3, 1080, accent)
          break
        case 'retro':
          for (const [inset, weight] of [[34, 10], [54, 3]]) {
            box(inset, inset, 1080 - 2 * inset, 1350 - 2 * inset, 'transparent', 0, { border: `${weight}px solid ${ink}`, boxSizing: 'border-box' })
          }
          break
        case 'map':
          box(0, 0, 1080, 1350, `repeating-linear-gradient(90deg, ${rgba(sub, 0.18)} 0 2px, transparent 2px 90px), repeating-linear-gradient(${rgba(sub, 0.18)} 0 2px, transparent 2px 90px)`)
          for (const [left, y, w, angle] of [[-20, 350, 1130, -6], [488, -40, 37, -16], [-20, 1030, 1130, 6]]) {
            box(left, y, w, w < 50 ? 1430 : 32, mix(bg, '#FFFFFF', dark ? 0.15 : 0.6), 0, { transform: `rotate(${angle}deg)` })
          }
          for (const [left, y] of [[150, 260], [790, 480], [490, 1080]]) {
            ellipse(left, y, 60, accent, { borderBottomRightRadius: '4px', transform: 'rotate(45deg)' })
            ellipse(left + 19, y + 19, 22, bg)
          }
          break
        case 'comment':
          box(0, 0, 1080, 120, surface)
          text('댓글', 72, 84, 936, 36, { size: 29, align: 'center', color: readable(ink, surface), font: 'bold' })
          break
      }
    }
    function cover() {
      const { title: value, tag, subtitle, image, gridImages } = params
      let y = top + 40
      let label = tag
      let description = subtitle
      let size = layout.size ?? 124
      if (panel === 'scrim') {
        y = 720
        size = 108
      } else if (layout.photo || image || params.grid || gridImages?.length) {
        size = 96
        if (panel === 'grid' || params.grid || gridImages?.length) {
          const w = (width - 16) / 2
          for (let i = 0; i < 4; i++) photo(x + i % 2 * (w + 16), top + Math.floor(i / 2) * 290, w, 274, gridImages?.[i])
          y = top + 600
        } else if (panel === 'phone') {
          box(256, top - 34, 568, 468, dark ? '#2A2A2A' : ink, 56)
          photo(270, top - 20, 540, 440, image, 44)
          box(470, top - 10, 140, 30, dark ? '#2A2A2A' : ink, 15)
          y = top + 480
        } else if (panel === 'bento') {
          photo(x, top, 560, 420, image, 36)
          box(x + 584, top, width - 584, 200, accent, 36)
          box(x + 584, top + 220, width - 584, 200, surface, 36)
          text(label, x + 610, top + 60, width - 630, 125, { size: 40, font: titleFont, color: onColor(accent), mode: null, emphasis: onColor(accent) })
          text(description, x + 610, top + 278, width - 630, 122, { size: 30, color: readable(ink, surface) })
          y = top + 470
          label = description = ''
        } else {
          photo(x, top, width, 520, image, panel === 'mag' ? 0 : 28)
          y = top + 565
        }
      }
      if (label) y = pill(label, x, y, width) + 28
      y = title(value, y, size, Math.max(80, bottom - y - (description ? 110 : 22)))
      text(description, x, y + 20, width, Math.max(43, bottom - y - 20), { size: bodyFont === 'pen' ? 52 : 38, color: muted })
    }
    function bodyCard() {
      let y = top
      if ((params.image || panel === 'phone') && panel !== 'scrim') {
        if (panel === 'phone') {
          box(301, y - 12, 478, 404, dark ? '#2A2A2A' : ink, 48)
          photo(313, y, 454, 380, params.image, 38)
        } else photo(x, y, width, 430, params.image, 28)
        y += 474
      }
      if (params.number) y = pill(params.number, x, y, 175, accent, onColor(accent), 30) + 33
      if (panel === 'comment') {
        ellipse(x, y, 72, accent)
        text(config.handle ?? '@내계정', x + 92, y, width - 92, 45, { size: 32, font: 'bold' })
        y = text(params.title, x + 92, y + 54, width - 92, 200, { size: 56, font: titleFont }) + 48
        for (const item of params.body ?? []) {
          ellipse(x + 92, y, 52, mix(surface, sub, 0.5))
          y = text(item, x + 160, y + 8, width - 160, 75, { size: 36 }) + 30
        }
        return
      }
      const lines = params.body ?? []
      const h = bottom - y
      y = title(params.title, y, (params.large ? 96 : 76) + (titleFont === 'pen' ? 40 : 0), Math.min(340, h * 0.37)) + 30
      if (params.note) y = pill(params.note, x, y, width, bodyInk, onColor(bodyInk), 30) + 32
      const perLine = Math.max(18, (bottom - y) / Math.max(1, lines.length) - 14)
      for (const value of lines) {
        const indent = marker(x, y)
        y = text(value, x + indent, y, width - indent, perLine, { size: bodyFont === 'pen' ? 68 : 46, lh: 1.38 }) + 14
      }
    }
    function list() {
      let y = title(params.heading, top, 80, 225) + 36
      const gap = Math.min(150, (bottom - y) / params.items.length)
      for (const [index, value] of params.items.entries()) {
        if (layout.marker === 'check') check(x, y + 6, 56)
        else {
          box(x, y + 2, 64, 64, accent, 16)
          text(index + 1, x, y + 11, 64, 48, { size: 36, color: onColor(accent), align: 'center', font: 'display' })
        }
        text(value, x + 92, y + 6, width - 92, gap - 25, { size: bodyFont === 'pen' ? 66 : 42 })
        if (index + 1 < params.items.length) line(x, y + gap - 18, width, 2, mix(actualBase, sub, 0.3))
        y += gap
      }
    }
    function steps() {
      let y = title(params.title, top, 80, 240) + 40
      const gap = Math.min(230, (bottom - y) / params.items.length)
      const diameter = Math.min(96, gap - 12)
      for (const [index, item] of params.items.entries()) {
        if (index + 1 < params.items.length) line(x + 45, y + diameter / 2, 6, gap)
        const left = x + (96 - diameter) / 2
        ellipse(left, y, diameter, accent)
        text(item.number, left + 5, y + diameter * 0.23, diameter - 10, diameter * 0.62,
          { size: 44, color: onColor(accent), align: 'center', font: 'display' })
        text(item.text, x + 130, y + Math.min(18, gap * 0.12), width - 130, gap - 24, { size: bodyFont === 'pen' ? 60 : 46 })
        y += gap
      }
    }
    function versus() {
      const other = config.layout === 'vs_split' ? surface : ink
      box(0, 0, 1080, 675, accent)
      box(0, 675, 1080, 675, other)
      const a = onColor(accent)
      const b = onColor(other)
      pill('A', x, 176, 100, a, accent, 34)
      pill('B', x, 715, 100, b, other, 34)
      if (params.round) pill(params.round, 816, 176, 192, a, accent, 30)
      text(params.a, x, 310, width, 244, { size: 84, font: titleFont, color: a, emphasis: a, mode: null, align: 'center' })
      text(params.b, x, 785, width, 300, { size: 84, font: titleFont, color: b, emphasis: b, mode: null, align: 'center' })
      ellipse(448, 583, 184, a)
      text('VS', 448, 630, 184, 112, { size: 76, font: 'display', color: onColor(a), align: 'center' })
    }
    function rank() {
      photo(x, top, width, 560, params.image, 28)
      const rankY = top + 360
      const [family, weight] = fonts.display
      const numberWidth = canvasMeasure(scratch, family, weight)(String(params.rank), 198)
      text(params.rank, x + 16, rankY, 480, 245, { size: 198, font: 'display', color: readable(accent, '#111111'), stroke: true })
      text('위', x + Math.min(505, numberWidth + 44), rankY + 124, 95, 80,
        { size: 48, font: titleFont, color: '#FFFFFF', stroke: true })
      let y = title(params.title, rankY + 265, 84, 115) + 20
      for (const value of params.body ?? []) {
        const indent = marker(x, y)
        y = text(value, x + indent, y, width - indent, (bottom - rankY - 420) / params.body.length - 10, { size: 42 }) + 10
      }
    }
    function beforeAfter() {
      const y = title(params.title, top, 92, 235) + 40
      const half = (width - 18) / 2
      const h = Math.min(640, bottom - y - 58)
      for (const [index, [name, value, image]] of [['바꾸기 전', params.before, params.imageBefore], ['바꾼 뒤', params.after, params.imageAfter]].entries()) {
        const left = x + index * (half + 18)
        if (image) photo(left, y, half, h, image, 28)
        else box(left, y, half, h, index ? mix(bg, accent, 0.24) : mix(bg, ink, 0.11), 28)
        pill(name, left + 20, y + 20, half - 40, index ? accent : '#111111')
        const fill = image ? '#111111' : index ? mix(bg, accent, 0.24) : mix(bg, ink, 0.11)
        if (image) box(left + 18, y + h - 200, half - 36, 174, fill, 18)
        text(value, left + 31, y + h - 181, half - 62, 140, {
          size: 56, align: 'center', font: titleFont, color: readable(image ? '#FFFFFF' : ink, fill), emphasis: readable(accent, fill), mode: null,
        })
      }
      ellipse(496, y + h / 2 - 44, 88, '#FFFFFF')
      text('→', 496, y + h / 2 - 32, 88, 68, { size: 44, font: 'bold', align: 'center', color: '#111111' })
    }
    function quote() {
      text('“', x, top + 40, 240, 245, { size: 200, font: 'serif', color: highlight })
      const y = title(params.text, top + 300, 88, 425) + 43
      line(x, y, 120, 6)
      text('— ' + params.by, x, y + 30, width, 90, { size: 38, color: muted })
    }
    function poll() {
      let y = title(params.title, top, 80, 225) + 50
      const gap = Math.min(188, (bottom - y) / params.bars.length)
      for (const [index, { label, percent }] of params.bars.entries()) {
        text(label, x, y, width - 120, gap * 0.4, { font: 'bold', size: 40 })
        text(percent + '%', right - 120, y, 120, gap * 0.4, { font: 'bold', size: 40, align: 'right', color: index ? bodyInk : highlight })
        box(x, y + gap * 0.45, width, 40, mix(actualBase, sub, 0.18), 20)
        if (percent) box(x, y + gap * 0.45, width * percent / 100, 40, index ? mix(accent, actualBase, 0.4) : accent, 20)
        y += gap
      }
    }
    function timeline() {
      let y = title(params.title, top, 80, 230) + 50
      const gap = Math.min(190, (bottom - y) / params.items.length)
      const axis = x + 170
      if (params.items.length > 1) line(axis - 3, y + 20, 6, gap * (params.items.length - 1), mix(actualBase, sub, 0.4))
      for (const item of params.items) {
        text(item.when, x, y, 140, gap - 12, { size: 44, font: 'display', color: highlight })
        ellipse(axis - 18, y + 4, 36, accent, { border: '5px solid ' + actualBase, boxSizing: 'border-box' })
        const after = text(item.title, axis + 50, y, right - axis - 50, gap * 0.47, { size: 42, font: 'bold' })
        text(item.detail, axis + 50, after + 4, right - axis - 50, gap - (after - y) - 11, { color: muted, size: 32 })
        y += gap
      }
    }
    function cta() {
      const y = top + Math.floor(height * 0.32)
      box(x, y - 126, 104, 80, accent, 30)
      box(x + 9, y - 57, 44, 32, accent, 0, { clipPath: 'polygon(40% 0, 100% 0, 0 100%)' })
      const after = title(params.headline, y, layout.size ?? 104, Math.min(360, bottom - y - 250))
      const guide = text(params.guide, x, after + 30, width, Math.max(55, bottom - after - 150), { size: bodyFont === 'pen' ? 54 : 40, color: muted })
      pill(params.button ?? params.keyword, x, guide + 46, width, bodyInk, onColor(bodyInk), 38)
    }

    background()
    layer = place(screen, 0, 0, 1080, 1350)
    used = top
    const draw = { cover, text: bodyCard, list, steps, vs: versus, rank, 'before-after': beforeAfter, quote, poll, timeline, cta }
    draw[kind]()
    if (!['vs', 'rank', 'before-after', 'cta'].includes(kind) && !(kind === 'cover' && panel === 'scrim')) {
      layer.style.transform = `translateY(${Math.max(0, Math.floor((bottom - used) * 0.42))}px)`
    }
    if (cardGallery) {
      layer = screen
      const page = (config.index ?? 0) + 1
      const total = config.total ?? 1
      const position = (page).toString().padStart(2, '0') + ' / ' + total.toString().padStart(2, '0')
      if (kind !== 'cover' && kind !== 'vs' && panel !== 'chat' && panel !== 'comment') {
        text(position, 800, Math.max(83, chromeTops[panel] ?? 83), 208, 39, { size: 26, align: 'right', color: muted })
      }
      const y = panel === 'paper' || panel === 'mag' ? 1203 : 1229
      const color = kind === 'vs' ? onColor(config.layout === 'vs_split' ? surface : ink) : isDarkPanel ? '#EEEEEE' : readable(sub, bg)
      text(config.handle ?? '@내계정', 72, y, 395, 38, { size: 26, color })
      if (kind !== 'cta') text(page < total ? '다음 →' : '저장하기', 700, y, 308, 38, { size: 26, color, align: 'right' })
    }
  }

  return { ready, seek, warnings }
}
