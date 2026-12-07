import { back, easeInOut } from '../../_kit/ease.mjs'
import { centered, faceBand, fade, fittedLabel, frame, seekView } from '../../_kit/ui.mjs'
import { photo } from '../../_kit/reel-photos.mjs'
import { originalFont } from '../../_kit/user-fonts.mjs'

export function create(root, ctx) {
  const plane = frame(root, ctx, true)
  const { width } = ctx.size
  const { count, size, text } = ctx.params
  const w = width * size
  const cards = Array.from({ length: count }, (_, i) => photo(plane, ctx, i, w, { broll: true }))
  const stamp = fittedLabel(plane, text, w * .26, w * .7, 1, { color: 'white', background: '#34d366',
    borderRadius: '.16em', padding: '.04em .2em', fontFamily: originalFont(ctx, 'prop.card-swipe', 'text', 'Black Han Sans'), zIndex: count + 1 })
  const per = Math.max(.7, (ctx.duration - .2) / count)
  const band = faceBand(ctx, w * 16 / 9, 'bottom', .6)
  return seekView(root, (t) => {
    const i = Math.min(count - 1, Math.floor(t / per))
    const q = (t - i * per) / per
    const { y, scale } = band(t)
    const out = easeInOut((q - .72) / .28)
    const x = width / 2 + out * width * 1.1
    const rotation = out * 25 + 3
    const alpha = fade(t, ctx.duration)
    cards.forEach((card, j) => {
      card.style.zIndex = j === i ? '2' : '1'
      centered(card, j === i ? x : width / 2, j === i ? y : y + w * .05 * scale,
        j === i ? scale : .92 * scale, j === i ? rotation : -3, j === i ? alpha : j === i + 1 ? alpha * .9 : 0)
    })
    const k = back((t - i * per - per * .3) / .3)
    centered(stamp, x + w * .05 * scale, y - w * .355 * scale, scale * (1.6 - .6 * k), rotation - 10, Math.min(1, k) * alpha)
  })
}
