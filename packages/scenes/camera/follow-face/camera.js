export function keyframes(params, ctx) {
  const count = Math.ceil(ctx.duration * 30)
  const scale = params.scale ?? 1.5
  return Array.from({ length: count + 1 }, (_, index) => {
    const t = ctx.duration * index / count
    const face = ctx.face(t)
    return { t, scale, cx: face?.cx ?? 0.5, cy: face?.cy ?? 0.5, rotate: 0 }
  })
}
