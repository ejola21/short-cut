import { easeInOut } from '../../_kit/ease.mjs'
import { clampUnit } from '../../_kit/grade-anim.mjs'
import { element, picture } from '../../_kit/effect-view.mjs'
import { randomAt } from '../../_kit/rng.mjs'

export function create(host, ctx) {
  const { width, height } = ctx.size
  const cell = Math.max(4, Math.floor(width * ctx.params.cell))
  const columns = Math.ceil(width / cell)
  const rows = Math.ceil(height / cell)
  const canvas = element('canvas', { position: 'absolute', inset: '0', width: '100%', height: '100%' })
  canvas.width = width
  canvas.height = height
  const paint = canvas.getContext('2d')
  host.append(canvas)
  const grid = document.createElement('canvas')
  grid.width = columns
  grid.height = rows
  const sampler = grid.getContext('2d')
  const img = picture(ctx.stills?.[0])
  const RGB = ctx.params.color.slice(1).match(/../gu).map((value) => Number.parseInt(value, 16))
  let pixels
  const ready = img.src ? img.decode().then(() => {
    sampler.drawImage(img, 0, 0, columns, rows)
    pixels = sampler.getImageData(0, 0, columns, rows).data
  }) : Promise.resolve()
  return { ready, seek(t) {
    const p = t / ctx.duration
    canvas.style.opacity = String(1 - easeInOut((p - 0.6) / 0.4))
    paint.fillStyle = ctx.params.bg
    paint.fillRect(0, 0, width, height)
    if (!pixels) return
    const blend = clampUnit((p - 0.3) / 0.35)
    for (let index = 0; index < rows * columns; index++) {
      const threshold = randomAt(5, index)
      const alpha = clampUnit((p * 1.7 - threshold * 0.95) / 0.3)
      if (!alpha) continue
      const sample = index * 4
      const lum = (pixels[sample] * 0.299 + pixels[sample + 1] * 0.587 + pixels[sample + 2] * 0.114) / 255
      const sparkle = (0.55 + 0.6 * lum) * (0.75 + 0.25 * Math.sin(threshold * 40 + t * 18))
      const color = RGB.map((channel, c) => Math.round(channel * sparkle * (1 - blend) + pixels[sample + c] * 1.15 * blend))
      paint.fillStyle = `rgb(${color.join(' ')})`
      paint.beginPath()
      paint.arc((index % columns + 0.5) * cell, (Math.floor(index / columns) + 0.5) * cell,
        (0.18 + 0.32 * Math.sqrt(lum)) * cell * alpha, 0, 2 * Math.PI)
      paint.fill()
    }
  } }
}
