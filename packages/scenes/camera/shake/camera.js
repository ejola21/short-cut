import { easeInOut, easeOutCubic } from '../../_kit/ease.mjs'
import { randomAt } from '../../_kit/rng.mjs'

export function keyframes(params, { duration, seed, speed, face, size }) {
  const count = Math.ceil(duration * 60)
  const phase = 2 * Math.PI * randomAt(seed, 0)
  const amount = params.amount ?? 0.012
  return Array.from({ length: count + 1 }, (_, index) => {
    const t = duration * index / count
    if (speed === 'fast') {
      const scale = 1.05 + ((params.scale ?? 1.3) - 1.05) * easeOutCubic(t / 0.25)
      const amplitude = amount * Math.max(0, 1 - t / (params.decay ?? 0.8))
      const target = face?.(t)
      return { t, scale, cx: (target?.cx ?? 0.5) + amplitude * Math.sin(71 * t),
        cy: (target?.cy ?? 0.5) + 0.1 / scale + amplitude * (size.width / size.height) * Math.cos(53 * t), rotate: 0 }
    }
    const edge = Math.min(t, duration - t)
    const scale = 1 + Math.min(amount * 3, 0.03) * easeInOut(edge / 0.5)
    const travel = (1 - 1 / scale) * 0.45
    return { t, scale, cx: 0.5 + travel * Math.sin(14 * t + phase),
      cy: 0.5 + travel * Math.cos(17 * t + phase), rotate: 0 }
  })
}
