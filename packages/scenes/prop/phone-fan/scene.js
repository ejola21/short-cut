import { back } from '../../_kit/ease.mjs'
import { centered, clamp, facePixels, fade, fittedLabel, frame, parts, seekView } from '../../_kit/ui.mjs'
import { phone } from '../../_kit/reel-photos.mjs'

export function create(root, ctx) {
  const plane = frame(root, ctx, true)
  const { width, height } = ctx.size
  const lines = parts(ctx.params.text, 2)
  const titles = lines.map((text, i) => fittedLabel(plane, text, width * 0.08, width * 0.72, 1,
    { textAlign: 'center', color: i ? '#101012' : 'white', background: i ? 'white' : 'transparent', padding: '0 .1em',
      textShadow: i ? 'none' : '0 .08em .17em #000c', fontWeight: 800 }))
  const phones = Array.from({ length: 4 }, (_, i) => phone(plane, ctx, i, width * 0.23))
  return seekView(root, (t) => {
    const face = facePixels(ctx, t)
    const titleY = Math.max(height * .08 + width * .05, face.y - face.w * 1.3 - width * .1 * lines.length)
    titles.forEach((node, i) => centered(node, width / 2, titleY + width * .105 * i, 1, 0, fade(t - 0.05 - i * .1, ctx.duration - 0.05 - i * .1, .18)))
    const cx = width * 0.25 + face.x * 0.5
    const cy = clamp(face.y + face.w * 1.1 + width * .23, height * .62, height - width * .21)
    phones.forEach((node, i) => {
      const offset = i - 1.5
      const k = back((t - 0.2 - i * 0.06) / 0.4)
      centered(node, cx + offset * width * 0.19 * k, cy + offset ** 2 * width * .025 * k, .9, -offset * 11 * k, fade(t - .2, ctx.duration - .2))
    })
  })
}
