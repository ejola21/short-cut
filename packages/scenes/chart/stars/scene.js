import { back, easeOutCubic } from '../../_kit/ease.mjs'
import { countUp, numberValue } from '../../_kit/numbers.mjs'
import { art, clamp, fade, ink, scene, svg } from '../../_kit/reel-text.mjs'

const starShape = 'm32 3 9 18 20 3-15 14 4 21-18-10-18 10 4-21L3 24l20-3Z'

export function create(root, ctx) {
  const rating = art(root, ctx, { height: 325 })
  Object.assign(rating.stage.style, { background: '#FFFFFFF2', borderRadius: '6%' })
  const icons = Array.from({ length: 5 }, (_, i) => {
    const style = `position:absolute;left:${12 + i * 15.2}%;width:14%;height:33%;top:8%`
    const layer = (fill) => {
      const icon = svg(rating.stage, 'svg', { viewBox: '0 0 64 64', style, 'aria-hidden': 'true' })
      svg(icon, 'path', { d: starShape, fill })
      return icon
    }
    layer('#E2E2E7')
    return layer(ctx.params.color ?? '#FFC400')
  })
  const { text, to = '4.9' } = ctx.params
  const ratingValue = rating.text(to, { y: 0.42, height: 0.34, size: 92, color: ink, shadow: false })
  const review = rating.text(text, { x: 0.05, width: 0.9, y: 0.77, height: 0.19, size: 40, color: '#565660', shadow: false })
  return scene((t) => {
    const p = easeOutCubic((t - 0.3) / 0.9)
    const value = numberValue(to)
    icons.forEach((star, i) => {
      const elapsed = t - 0.15 - i * 0.14
      star.style.opacity = String(clamp(elapsed / 0.09))
      star.style.transform = `scale(${0.62 + 0.38 * back(elapsed / 0.24)})`
      star.style.clipPath = `inset(0 ${(1 - clamp(value - i)) * 100}% 0 0)`
    })
    ratingValue.firstElementChild.textContent = countUp(0, to, p)
    const match = String(text).match(/[0-9][0-9,]*/u)
    if (match) review.firstElementChild.textContent = text.replace(match[0], countUp(0, match[0], p))
    rating.stage.style.opacity = String(fade(ctx, t, 0.1))
  })
}
