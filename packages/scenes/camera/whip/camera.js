import { easeOutCubic } from '../../_kit/ease.mjs'

export function keyframes({ rampSec = 0.35, from = 'right' }, { duration }) {
  const count = Math.ceil(duration * 60)
  return Array.from({ length: count + 1 }, (_, index) => {
    const t = duration * index / count
    const offset = 1 - easeOutCubic(t / rampSec)
    return { t, scale: 1, cx: 0.5 + (from === 'right' ? -offset : offset), cy: 0.5, rotate: 0,
      fill: 'blur', blurX: offset }
  })
}
