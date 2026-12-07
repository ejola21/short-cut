import { easeOutCubic, motion } from '../../_kit/ease.mjs'

export function keyframes(params, { duration, speed, face }) {
  const count = Math.ceil(duration * 60)
  return Array.from({ length: count + 1 }, (_, index) => {
    const t = duration * index / count
    if (speed === 'fast') {
      const scale = 1 + ((params.scale ?? 1.45) - 1) * easeOutCubic(t / (params.rampSec ?? 0.18))
      const target = face?.(t)
      return { t, scale, cx: target?.cx ?? 0.5, cy: (target?.cy ?? 0.5) + 0.08 / scale, rotate: 0 }
    }
    return { t, scale: motion({ scale: params.scale ?? 1.16, rampSec: params.rampSec ?? 0.3 }, duration, t).scale,
      cx: 0.5, cy: 0.5, rotate: 0 }
  })
}
