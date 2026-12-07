import { back, easeInOut } from '../../_kit/ease.mjs'
import { clampUnit } from '../../_kit/grade-anim.mjs'
import { box, element, label, picture, fitLabel, readyImages } from '../../_kit/effect-view.mjs'

export function create(host, ctx) {
  const { width, height } = ctx.size
  const canvas = element('canvas', { position: 'absolute', inset: '0', width: '100%', height: '100%' })
  canvas.width = width
  canvas.height = height
  const draw = canvas.getContext('2d')
  const mosaic = document.createElement('canvas')
  const sample = mosaic.getContext('2d')
  const still = picture(ctx.stills?.[0])
  host.append(canvas)
  const panel = box({ top: '10%', left: '15%', width: '70%', minHeight: '11%', borderRadius: '1.2em',
    boxSizing: 'border-box', padding: '1em 1.2em', background: '#f5f5f7f0', color: '#141416',
    font: `500 ${width * 0.028}px Pretendard`, boxShadow: '0 .22em .75em #0007' })
  const { text } = ctx.params
  const caption = label(text, { position: 'static', marginBottom: '.6em' })
  const bar = element('div', { height: '0.75em', borderRadius: '1em', background: '#d7d7dc', overflow: 'hidden' })
  const fill = element('div', { height: '100%', borderRadius: '1em', background: '#007aff' })
  const percent = element('div', { marginTop: '.3em', textAlign: 'right', color: '#6e6e6e' })
  bar.append(fill)
  panel.append(caption, bar, percent)
  host.append(panel)
  const ready = Promise.all([readyImages(host), still.src && still.decode(),
    fitLabel(caption, text, width * 0.61, height * 0.075, 'Pretendard', width * 0.028, 500)])
  return { ready, seek(t) {
    const p = t / ctx.duration
    const progress = easeInOut(p)
    const strength = p ** 1.6
    draw.clearRect(0, 0, width, height)
    draw.imageSmoothingEnabled = true
    if (still.naturalWidth && strength > 0) {
      const frame = Math.floor(t * 30 + 1e-7)
      for (let row = 0; row < Math.floor(2 + strength * 10); row++) {
        const y = Math.floor(ctx.random(frame * 31 + row * 3) * (height - 1))
        const h = Math.min(height - y, Math.max(1, Math.floor(height * (0.008 + ctx.random(frame * 31 + row * 3 + 1) * 0.047))))
        const slide = width * 0.08 * strength * (2 * ctx.random(frame * 31 + row * 3 + 2) - 1)
        draw.drawImage(still, 0, y * still.naturalHeight / height, still.naturalWidth,
          h * still.naturalHeight / height, slide, y, width, h)
      }
      if (p > 0.82) {
        const q = clampUnit((p - 0.82) / 0.18)
        const pixel = 1 + Math.floor(q * 40 * width / 1080)
        mosaic.width = Math.max(1, Math.floor(width / pixel))
        mosaic.height = Math.max(1, Math.floor(height / pixel))
        sample.drawImage(still, 0, 0, mosaic.width, mosaic.height)
        draw.imageSmoothingEnabled = false
        draw.drawImage(mosaic, 0, 0, width, height)
        draw.fillStyle = `rgb(0 0 0 / ${0.6 * q})`
        draw.fillRect(0, 0, width, height)
      }
    }
    panel.style.scale = String(0.8 + 0.2 * back(t / 0.3))
    panel.style.opacity = String(clampUnit(t / 0.1))
    fill.style.width = `${100 * Math.max(0.03, progress)}%`
    percent.textContent = `${Math.floor(progress * 100)}%`
  } }
}
