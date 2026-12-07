import { motion } from '../../_kit/ease.mjs'
import { insetProgress, profileGrid, splitProgress } from '../../_kit/grade-anim.mjs'
import { photoCamera, photoOnLeft, shoulderCamera } from '../../_kit/side-camera.mjs'

function framedCamera(params, ctx, t) {
  const { duration } = ctx
  if (params.motion === 'shoulder') return shoulderCamera(ctx.face(t), Math.min(1, t / duration), params.zoom)
  if (params.motion === 'photo-side') {
    return photoCamera(ctx.face(t), photoOnLeft(params.side, ctx.face(0)), params.zoom)
  }
  if (params.motion === 'reel') {
    const k = insetProgress(t, duration)
    const scale = 1 - 0.2 * k
    return { scale, cx: 0.5, cy: 0.5 + 0.08 * (1 - scale) / scale, fill: 'blur' }
  }
  if (params.motion === 'grid') {
    return { scale: 1 - (1 - profileGrid.tileWidth) * profileGrid.progress(t), cx: 0.5, cy: 0.5, fill: 'blur' }
  }
  const broll = params.motion === 'broll'
  const offset = broll ? 0.72 - (ctx.face(t)?.cy ?? 0.42) : (params.height ?? 0.36) * (params.push ?? 0.72)
  return { scale: 1, cx: 0.5, cy: 0.5 - offset * splitProgress(t, duration, broll), fill: 'blur' }
}

export function keyframes(params, ctx) {
  const count = Math.ceil(ctx.duration * 30)
  return Array.from({ length: count + 1 }, (_, index) => {
    const t = ctx.duration * index / count
    if (params.motion && params.motion !== 'slow') return { t, rotate: 0, ...framedCamera(params, ctx, t) }
    const { scale, weight } = motion(params, ctx.duration, t)
    const target = params.focus === 'face' ? ctx.face?.(t) : undefined
    return { t, scale, cx: 0.5 + ((target?.cx ?? 0.5) - 0.5) * weight,
      cy: 0.5 + ((target?.cy ?? 0.5) - 0.5) * weight, rotate: 0 }
  })
}
