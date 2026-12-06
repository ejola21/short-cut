import { easeInOut } from '../../_kit/ease.mjs'
import { randomAt } from '../../_kit/rng.mjs'

export function keyframes(params, { duration, seed }) {
  const count = Math.ceil(duration * 60)
  const phase = 2 * Math.PI * randomAt(seed, 0)
  const amount = params.amount ?? 0.012
  return Array.from({ length: count + 1 }, (_, index) => {
    const t = duration * index / count
    const edge = Math.min(t, duration - t)
    const scale = 1 + Math.min(amount * 3, 0.03) * easeInOut(edge / 0.5)
    const travel = (1 - 1 / scale) * 0.45
    return { t, scale, cx: 0.5 + travel * Math.sin(14 * t + phase),
      cy: 0.5 + travel * Math.cos(17 * t + phase), rotate: 0 }
  })
}
