import { easeOutCubic } from '../../_kit/ease.mjs'
import { centered, faceBand, fade, fittedLabel, frame, parts, seekView, softCard } from '../../_kit/ui.mjs'
import { photo } from '../../_kit/reel-photos.mjs'

export function create(root, ctx) {
  const plane = frame(root, ctx, true)
  const { width, height } = ctx.size
  const size = width * ctx.params.size
  const words = parts(ctx.params.text, 6)
  const cards = words.map((text, i) => {
    const paper = softCard(plane, { width: `${size}px`, height: `${size * 1.22}px`, borderRadius: 0,
      padding: `${size * .05}px`, background: '#fff', textAlign: 'center' })
    photo(paper, ctx, i, size * .9, { height: size * .9, radius: 0, shadow: false, broll: true, vary: false }).style.objectPosition = 'center 30%'
    fittedLabel(paper, text, size * .11, size * .9, 2, { paddingTop: '.32em', fontFamily: 'Nanum Pen' })
    return paper
  })
  const band = faceBand(ctx, size * 1.22, 'bottom', .6)
  const gap = Math.min(.45, ctx.duration * .5 / cards.length)
  return seekView(root, (t) => {
    const { y, scale } = band(t)
    const step = Math.min(width * .3 * scale, width * .51 / Math.max(1, cards.length - 1))
    cards.forEach((card, i) => {
      const age = t - .1 - i * gap
      const k = easeOutCubic(age / .45)
      const tilt = cards.length === 1 ? 5 : i ? (ctx.random(i) * 18 - 9) : 0
      centered(card, width / 2 + (i - (cards.length - 1) / 2) * step, y - (1 - k) * height * .6,
        scale, tilt * k - (1 - k) * 25, fade(age, ctx.duration - .1 - i * gap))
    })
  })
}
