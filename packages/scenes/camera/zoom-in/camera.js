export function keyframes(params, ctx) {
  return Array.from({ length: 31 }, (_, index) => {
    const p = index / 30
    const ease = p * p * (3 - 2 * p)
    return { t: p * ctx.duration, scale: 1 + ((params.scale ?? 1.5) - 1) * ease, cx: 0.5, cy: 0.5, rotate: 0 }
  })
}
