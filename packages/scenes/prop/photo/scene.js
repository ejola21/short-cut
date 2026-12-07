import { back, easeOutCubic } from '../../_kit/ease.mjs'
import { centered, clamp, element, faceBand, fade, fittedLabel, frame, seekView } from '../../_kit/ui.mjs'
import { photo } from '../../_kit/reel-photos.mjs'
import { faceAfterCamera, photoCamera, photoOnLeft } from '../../_kit/side-camera.mjs'
import { safeArea } from '../../_kit/safe-area.mjs'

export function create(root, ctx) {
  const plane = frame(root, ctx, true)
  const { width, height } = ctx.size
  const { look, color, text, angle, size, side, pos, zoom } = ctx.params
  const note = look === 'note'
  const w = width * size
  const picture = photo(plane, ctx, 0, w, { broll: true, vary: false, radius: w * .05, border: note ? width * .008 : 0 })
  let band
  let imageHeight
  function placement(t) {
    if (!band) {
      imageHeight = w * picture.naturalHeight / picture.naturalWidth
      picture.style.height = `${imageHeight}px`
      const bandContext = pos === 'side' ? { ...ctx, params: { ...ctx.params, pos: 'bottom' } } : ctx
      band = faceBand(bandContext, imageHeight + (note ? width * .16 : 0), 'bottom', .55)
    }
    return band(t)
  }
  const left = photoOnLeft(side, ctx.face(0))
  if (!note) return seekView(root, (t) => {
    if (pos === 'side') {
      const original = ctx.face(t)
      const face = faceAfterCamera(original, photoCamera(original, left, zoom))
      const imageHeight = w * picture.naturalHeight / picture.naturalWidth
      picture.style.height = `${imageHeight}px`
      const margin = left ? safeArea.left : safeArea.right
      const room = (left ? face.cx : 1 - face.cx) - face.w * .6 - margin
      const scale = Math.max(0, Math.min(1, room * width / w, height * (1 - safeArea.top - safeArea.bottom) / imageHeight))
      const home = left ? margin * width + w * scale / 2 : (1 - margin) * width - w * scale / 2
      const half = imageHeight * scale / 2
      const y = Math.max(height * safeArea.top + half,
        Math.min(height * (1 - safeArea.bottom) - half, face.cy * height + face.w * width * .1))
      const k = Math.min(easeOutCubic(t / .45), easeOutCubic((ctx.duration - t) / .4))
      const away = left ? -w : width + w
      centered(picture, away + (home - away) * k, y, scale, (left ? -3 : 3) * (1 - k))
      return
    }
    const { y, scale } = placement(t)
    const k = Math.min(easeOutCubic(t / .45), easeOutCubic((ctx.duration - t) / .4))
    const home = (left ? width * .12 + w * scale / 2 : width * .88 - w * scale / 2)
    const away = left ? -w : width + w
    centered(picture, away + (home - away) * k, y, scale, (left ? 3 : -3) * (1 - k))
  })

  const label = fittedLabel(plane, text, width * .095, width * .57, 2, { color, fontFamily: 'Nanum Pen', textShadow: '0 .07em .16em #000a' })
  const canvas = element(plane, { position: 'absolute', inset: '0' }, undefined, 'canvas')
  canvas.width = width
  canvas.height = height
  const g = canvas.getContext('2d')
  return seekView(root, (t) => {
    const { y, scale } = placement(t)
    const py = y + width * .07 * scale
    const k = back(t / .35)
    const q = easeOutCubic((t - .25) / .4)
    const alpha = fade(t, ctx.duration)
    centered(picture, width * .54, py, scale * (.8 + .2 * k), -angle * k, alpha)
    const ly = y - (imageHeight / 2 + width * .025) * scale
    centered(label, width * .42, ly, scale, 4, alpha * clamp(q * 2))
    g.clearRect(0, 0, width, height)
    g.lineWidth = width * .006
    g.lineCap = 'round'
    g.strokeStyle = color
    g.globalAlpha = alpha
    const startX = width * .64
    const endX = width * .54 - w * .10 * scale
    const endY = py - imageHeight * .34 * scale
    const point = (p) => [startX + (endX - startX) * p + Math.sin(p * Math.PI) * width * .06, ly + (endY - ly) * p]
    g.beginPath()
    g.moveTo(...point(0))
    for (let i = 1; i <= Math.floor(q * 20); i++) g.lineTo(...point(i / 20))
    if (q >= .98) {
      const [x, yy] = point(1)
      const [bx, by] = point(.9)
      const angle = Math.atan2(yy - by, x - bx)
      for (const s of [-2.6, 2.6]) {
        g.moveTo(x, yy)
        g.lineTo(x + width * .03 * Math.cos(angle + s), yy + width * .03 * Math.sin(angle + s))
      }
    }
    g.stroke()
  })
}
