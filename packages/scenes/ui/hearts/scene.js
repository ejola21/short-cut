import { easeOutCubic } from '../../_kit/ease.mjs'
import { clamp, element, fade, frame, seekView } from '../../_kit/ui.mjs'
import { emojiUrl } from '../../_kit/emoji/index.mjs'
import { safeArea } from '../../_kit/safe-area.mjs'

export function create(root, ctx) {
  const plane = frame(root, ctx, true)
  const { width, height } = ctx.size
  const rate = ctx.params.speed
  const maxAge = 2.2
  const canvas = element(plane, { position: 'absolute', inset: '0' }, undefined, 'canvas')
  canvas.width = width
  canvas.height = height
  const g = canvas.getContext('2d')
  const image = element(plane, { display: 'none' }, undefined, 'img')
  image.src = emojiUrl('❤️')
  const colors = ['#ff3040', '#ff6e96', '#fff', '#ffc83c']
  const assets = colors.map(() => document.createElement('canvas'))
  const size = width * .08
  const total = Math.floor(ctx.duration * rate)
  const scene = seekView(root, (t) => {
    const last = Math.min(total - 1, Math.floor(t * rate))
    g.clearRect(0, 0, width, height)
    for (let i = Math.max(0, last - Math.ceil(maxAge * rate)); i <= last; i++) {
      const age = t - i / rate
      if (age > maxAge) continue
      const p = age / maxAge
      const scale = [.7, 1, 1.3][Math.floor(ctx.random(i * 4) * 3)]
      const h = size * scale * (.5 + .5 * clamp(age / .2))
      const x = width * (ctx.params.x + Math.sin(age * 3 + i) * .05 + (2 * ctx.random(i * 4 + 1) - 1) * .03)
      const y = height * (.75 - easeOutCubic(p) * .55)
      const stamp = assets[Math.floor(ctx.random(i * 4 + 2) * assets.length)]
      g.save()
      g.globalAlpha = (1 - clamp((p - .7) / .3)) * fade(t, ctx.duration, .001)
      g.translate(Math.min(x, width * (1 - safeArea.right - .05 * scale)), y)
      g.rotate((ctx.random(i * 4 + 3) * 30 - 15) * Math.PI / 180)
      g.drawImage(stamp, -h / 2, -h / 2, h, h)
      g.restore()
    }
  })
  return { ...scene, ready: scene.ready.then(() => {
    assets.forEach((stamp, i) => {
      stamp.width = stamp.height = Math.ceil(size * 1.3)
      const pencil = stamp.getContext('2d')
      pencil.drawImage(image, 0, 0, stamp.width, stamp.height)
      pencil.globalCompositeOperation = 'source-in'
      pencil.fillStyle = colors[i]
      pencil.fillRect(0, 0, stamp.width, stamp.height)
    })
  }) }
}
