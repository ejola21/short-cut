import { easeOutCubic, motion } from '../../_kit/ease.mjs'

export function keyframes(params, { duration, speed, face }) {
  const count = Math.ceil(duration * 60)
  return Array.from({ length: count + 1 }, (_, index) => {
    const t = duration * index / count
    if (speed === 'fast') {
      if (params.motion === 'flash' || params.motion === 'return') {
        const scale = 1 + ((params.scale ?? 1.12) - 1) *
          (1 - easeOutCubic(t / (params.returnSec ?? params.rampSec ?? 0.6)))
        const target = face?.(t)
        return { t, scale, cx: target?.cx ?? 0.5, cy: (target?.cy ?? 0.5) + 0.08 / scale, rotate: 0 }
      }
      const weight = params.hold === false ? easeOutCubic(Math.min(t, duration - t) / (params.rampSec ?? 0.18))
        : easeOutCubic(t / (params.rampSec ?? 0.18))
      const scale = 1 + ((params.scale ?? 1.45) - 1) * weight
      const target = params.focus === 'center' ? undefined : face?.(t)
      return { t, scale, cx: target?.cx ?? 0.5, cy: (target?.cy ?? 0.5) + 0.08 / scale, rotate: 0 }
    }
    const { scale, weight } = motion({ scale: params.scale ?? 1.16, rampSec: params.rampSec ?? 0.3, hold: params.hold }, duration, t)
    const target = params.focus === 'face' ? face?.(t) : undefined
    return { t, scale, cx: 0.5 + ((target?.cx ?? 0.5) - 0.5) * weight,
      cy: 0.5 + ((target?.cy ?? 0.5) - 0.5) * weight, rotate: 0 }
  })
}
