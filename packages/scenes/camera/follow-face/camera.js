import { motion } from '../../_kit/ease.mjs'

function averageCenter(ctx, t) {
  let cx = 0
  let cy = 0
  let total = 0
  for (let offset = -9; offset <= 9; offset++) {
    const time = Math.max(0, Math.min(ctx.duration, t + offset / 30))
    const face = ctx.face(time)
    const weight = 10 - Math.abs(offset)
    cx += (face?.cx ?? 0.5) * weight
    cy += (face?.cy ?? 0.5) * weight
    total += weight
  }
  return { cx: cx / total, cy: cy / total }
}

export function keyframes(params, ctx) {
  const count = Math.ceil(ctx.duration * 30)
  return Array.from({ length: count + 1 }, (_, index) => {
    const t = ctx.duration * index / count
    const { scale, weight } = motion(params, ctx.duration, t)
    const face = averageCenter(ctx, t)
    return { t, scale, cx: 0.5 + (face.cx - 0.5) * weight, cy: 0.5 + (face.cy - 0.5) * weight, rotate: 0 }
  })
}
