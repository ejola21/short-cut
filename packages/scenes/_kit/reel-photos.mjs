import { element, label } from './ui.mjs'

const photos = ['001', '014', '027', '041', '058', '073']
const adjustments = ['saturate(1.3)', 'grayscale(1)', 'sepia(.2) saturate(1.3)', 'hue-rotate(15deg) saturate(.8)', 'brightness(.8) saturate(.8)']

export function photo(parent, ctx, index, width, { height = width * 16 / 9, radius = width * 0.07, broll = false,
  shadow = true, vary = true, border = 0 } = {}) {
  const pool = broll ? photos.slice(0, 5) : photos
  const fallback = `/scenes/_media/${broll ? 'broll' : 'photos'}/${pool[index % pool.length]}.jpg`
  const src = ctx.stills?.length ? ctx.stills[index % ctx.stills.length] : fallback
  const img = element(parent, { display: 'block', boxSizing: 'border-box', objectFit: 'cover', width: `${width}px`,
    height: `${height}px`, borderRadius: `${radius}px`, background: '#1a1a20', border: `${border}px solid white`,
    ...(shadow && { boxShadow: '0 .26em .6em #0007' }),
    ...(vary && !ctx.params.images && { filter: adjustments[index % adjustments.length] }) }, undefined, 'img')
  img.alt = ''
  img.src = src
  return img
}

export function reelPainter(parent, ctx, count, width, radius = width * .07) {
  const canvas = element(parent, { position: 'absolute', inset: '0' }, undefined, 'canvas')
  canvas.width = ctx.size.width
  canvas.height = ctx.size.height
  const g = canvas.getContext('2d')
  const sources = Array.from({ length: count }, (_, i) => {
    const img = photo(parent, ctx, i, width, { shadow: false })
    img.style.display = 'none'
    return img
  })
  const height = width * 16 / 9
  return {
    clear() { g.clearRect(0, 0, canvas.width, canvas.height) },
    draw(index, x, y, scale, degrees, alpha, stretch = 1, brightness = 1) {
      if (alpha <= 0 || scale <= 0) return
      const image = sources[index]
      const sourceScale = Math.max(width / image.naturalWidth, height / image.naturalHeight)
      const sw = width / sourceScale
      const sh = height / sourceScale
      g.save()
      g.translate(x, y)
      g.rotate(degrees * Math.PI / 180)
      g.scale(scale * stretch, scale)
      g.globalAlpha = alpha
      g.beginPath()
      g.roundRect(-width / 2, -height / 2, width, height, radius)
      g.shadowBlur = Math.max(2, width / 16)
      g.shadowOffsetY = width / 22
      g.shadowColor = '#0009'
      g.fillStyle = '#18181c'
      g.fill()
      g.shadowColor = 'transparent'
      g.clip()
      g.filter = `${image.style.filter || 'brightness(1)'} brightness(${brightness})`
      g.drawImage(image, (image.naturalWidth - sw) / 2, (image.naturalHeight - sh) / 2, sw, sh,
        -width / 2, -height / 2, width, height)
      g.filter = 'none'
      g.strokeStyle = '#0004'
      g.lineWidth = 2
      g.stroke()
      g.restore()
    },
  }
}

export function reelGrid(parent, ctx, columns, rows, width, start = 0) {
  const gap = width * 0.018
  const cell = (width - gap * (columns - 1)) / columns
  const grid = element(parent, { display: 'grid', gridTemplateColumns: `repeat(${columns},1fr)`, gap: `${gap}px` })
  for (let i = 0; i < columns * rows; i++) photo(grid, ctx, start + i, cell, {
    height: cell * (rows === 3 ? 1 : 1.28), radius: cell * 0.05, shadow: false,
  })
  return grid
}

export function phone(parent, ctx, index, width) {
  const edge = width * 0.023
  const node = element(parent, { position: 'relative', padding: `${edge}px`, background: '#0e0e10',
    borderRadius: `${width * 0.16}px`, boxShadow: '0 .22em .55em #0007' })
  photo(node, ctx, index, width - edge * 2, { height: width * 2 - edge * 2, radius: width * 0.135, shadow: false })
  label(node, '', { position: 'absolute', left: '36%', width: '28%', top: '2.5%', height: '2%', borderRadius: '1em', background: '#000' })
  return node
}
