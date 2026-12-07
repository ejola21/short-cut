import { easeInOut } from '../../_kit/ease.mjs'
import { centered, element, facePixels, fade, frame, seekView } from '../../_kit/ui.mjs'

export function create(root, ctx) {
  const plane = frame(root, ctx)
  const { width, height } = ctx.size
  const w = width * .84
  const h = width * .2
  const canvas = element(plane, { width: `${w}px`, height: `${h}px` }, undefined, 'canvas')
  canvas.width = Math.ceil(w)
  canvas.height = Math.ceil(h)
  const g = canvas.getContext('2d')
  const samples = Array.from({ length: 60 }, (_, i) => (.15 + .85 * ctx.random(i)) * (.55 + .45 * Math.sin(i * .33)))
  return seekView(root, (t) => {
    const face = facePixels(ctx, t)
    const p = easeInOut((t - .25) / .5)
    const panel = width * (.84 - .4 * p)
    g.clearRect(0, 0, w, h)
    g.fillStyle = '#121218f0'
    g.fillRect((w - panel) / 2, 0, panel, h)
    const step = width * .3 / samples.length
    g.fillStyle = '#fff4de'
    samples.forEach((value, i) => {
      const size = value * h * .36
      g.fillRect(w * .5 - width * .15 + i * step, h * .5 - size, step * .46, size * 2)
    })
    g.fillStyle = '#ee2222'
    for (let i = width * .166; i < panel / 2; i += width * .016) {
      for (const sign of [-1, 1]) {
        g.beginPath()
        g.arc(w / 2 + sign * i, h / 2, width * .0045, 0, Math.PI * 2)
        g.fill()
      }
    }
    centered(canvas, width / 2, Math.max(height * .12 + h / 2, face.y - face.w * 1.75), 1, 0, fade(t, ctx.duration, .2))
  })
}
