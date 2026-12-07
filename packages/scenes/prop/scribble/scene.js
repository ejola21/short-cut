import { back, easeInOut, easeOutCubic } from '../../_kit/ease.mjs'
import { centered, clamp, element, facePixels, fade, fittedLabel, frame, seekView } from '../../_kit/ui.mjs'

export function create(root, ctx) {
  const plane = frame(root, ctx, true)
  const { width, height } = ctx.size
  const { color, text } = ctx.params
  const canvas = element(plane, { position: 'absolute', inset: '0' }, undefined, 'canvas')
  canvas.width = width
  canvas.height = height
  const g = canvas.getContext('2d')
  const caption = fittedLabel(plane, text, width * .075, width * .28, 2, {
    textAlign: 'center', color, fontFamily: 'Nanum Pen', textShadow: '0 .08em .2em #0008',
  })
  function stroke(points) {
    if (points.length < 2) return
    g.beginPath()
    g.moveTo(...points[0])
    points.slice(1).forEach((point) => g.lineTo(...point))
    g.stroke()
  }
  return seekView(root, (t) => {
    g.clearRect(0, 0, width, height)
    g.lineCap = 'round'
    g.lineJoin = 'round'
    g.lineWidth = width / 130
    g.strokeStyle = color
    g.globalAlpha = fade(t, ctx.duration)
    const { x, y, w } = facePixels(ctx, t)
    const ring = Array.from({ length: 70 }, (_, i) => {
      const a = -1.9 + 2.16 * Math.PI * i / 69
      return [x + w * (1 + .04 * Math.sin(3 * a)) * Math.cos(a), y + 1.3 * w * (1 + .04 * Math.cos(2 * a)) * Math.sin(a)]
    })
    stroke(ring.slice(0, Math.floor(ring.length * easeInOut(t / .5))))
    const lx = clamp(x + w * 2.3, width * .25, width * .74)
    const ly = Math.max(height * .105, y - w * 2.4)
    const arrow = Array.from({ length: 40 }, (_, i) => {
      const p = i / 39
      return [(lx - w * .3) * (1 - p) + (x + w * .85) * p + Math.sin(p * Math.PI) * w * .27,
        (ly + w * .5) * (1 - p) + (y - w * .975) * p]
    })
    const q = easeOutCubic((t - .45) / .35)
    stroke(arrow.slice(0, Math.floor(arrow.length * q)))
    if (q >= .99) {
      const [ex, ey] = arrow.at(-1)
      const [bx, by] = arrow.at(-3)
      const angle = Math.atan2(ey - by, ex - bx)
      for (const turn of [-2.6, 2.6]) stroke([[ex, ey], [ex + width * .035 * Math.cos(angle + turn), ey + width * .035 * Math.sin(angle + turn)]])
    }
    const stars = [[x - 1.9 * w, y - 1.2 * w], [x - 1.5 * w, y + .6 * w], [x + 1.6 * w, y + .3 * w]]
    stars.forEach(([sx, sy], i) => {
      const s = w * .28 * back((t - .8 - i * .1) / .25)
      if (!s) return
      stroke([[sx - s, sy], [sx + s, sy]])
      stroke([[sx, sy - s], [sx, sy + s]])
    })
    centered(caption, lx, ly, .7 + .3 * back((t - .7) / .3), -8, fade(t - .7, ctx.duration - .7))
  })
}
