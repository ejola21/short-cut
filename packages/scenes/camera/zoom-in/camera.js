import { motion } from '../../_kit/ease.mjs'

export function keyframes(params, ctx) {
  const count = Math.ceil(ctx.duration * 30)
  return Array.from({ length: count + 1 }, (_, index) => {
    const t = ctx.duration * index / count
    const { scale } = motion(params, ctx.duration, t)
    return { t, scale, cx: 0.5, cy: 0.5, rotate: 0 }
  })
}
