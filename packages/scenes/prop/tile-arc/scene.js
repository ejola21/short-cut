import { back } from '../../_kit/ease.mjs'
import { centered, clamp, facePixels, fade, fittedLabel, frame, label, parts, seekView, softCard } from '../../_kit/ui.mjs'

export function create(root, ctx) {
  const plane = frame(root, ctx)
  const { width, height } = ctx.size
  const size = width * ctx.params.size
  const words = parts(ctx.params.text)
  const outer = words.length <= 5 ? words.length : Math.ceil(words.length / 2 + 0.5)
  const tiles = words.map((word, i) => {
    const tile = softCard(plane, { width: `${size}px`, height: `${size * 1.25}px`, textAlign: 'center',
      background: '#18181ce8', border: '1px solid #fff4', padding: '.25em', color: 'white' })
    label(tile, String(i + 1).padStart(2, '0'), { font: `500 ${size * 0.42}px Noto Serif KR`, color: '#fff4de' })
    fittedLabel(tile, word, size * 0.15, size * 0.87)
    const row = i >= outer
    const j = row ? i - outer + 0.5 : i
    const angle = Math.PI * (0.86 - 0.72 * j / Math.max(1, row ? words.length - outer : outer - 1))
    return { tile, angle, radius: width * (row ? 0.27 : 0.4) }
  })
  return seekView(root, (t) => {
    const face = facePixels(ctx, t)
    tiles.forEach(({ tile, angle, radius }, i) => {
      const age = t - i * 0.035
      const enter = back(age / 0.3)
      const x = clamp(width * 0.3 + face.x * 0.4 + radius * Math.cos(angle), width * 0.23, width * 0.77)
      const y = Math.max(height * .08 + size * .78, face.y + face.w * 0.1 - radius * Math.sin(angle) * 1.05)
      centered(tile, x, y + (1 - enter) * width * .037, 0.5 + 0.5 * enter, (angle - Math.PI / 2) * 54 / Math.PI, fade(age, ctx.duration - i * 0.035))
    })
  })
}
