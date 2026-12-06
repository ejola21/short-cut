import { motion } from '../../_kit/ease.mjs'

export function keyframes(params, { duration }) {
  const count = Math.ceil(duration * 60)
  return Array.from({ length: count + 1 }, (_, index) => {
    const t = duration * index / count
    return { t, scale: motion({ scale: params.scale ?? 1.16, rampSec: params.rampSec ?? 0.3 }, duration, t).scale,
      cx: 0.5, cy: 0.5, rotate: 0 }
  })
}
