const clamp = (value) => Math.max(0, Math.min(1, value))

export const easeIn = (t) => clamp(t) ** 2
export const easeOut = (t) => 1 - (1 - clamp(t)) ** 2
export const easeOutCubic = (t) => 1 - (1 - clamp(t)) ** 3
export function easeInOut(t) {
  const p = clamp(t)
  return p * p * (3 - 2 * p)
}
export function back(t) {
  const p = clamp(t) - 1
  return 1 + p * p * (2.70158 * p + 1.70158)
}
export function spring(t) {
  const p = clamp(t)
  return p === 1 ? 1 : 1 - Math.exp(-7 * p) * Math.cos(11 * p)
}

const maxZoomPerSecond = 0.15
const easePeakSlope = 1.5

export function motion(params, duration, t) {
  const ramp = params.rampSec ?? 0.6
  if (duration < 2 * ramp) return { scale: 1, weight: 0 }
  const motionDuration = params.hold ? Math.max(2 * ramp, duration * 0.8) : duration
  const requestedGain = (params.scale ?? 1.5) - 1
  const maxGain = maxZoomPerSecond * motionDuration / (2 * easePeakSlope)
  const gain = Math.max(-maxGain, Math.min(requestedGain, maxGain))
  const transition = Math.max(ramp, Math.abs(gain) * easePeakSlope / maxZoomPerSecond)
  const p = Math.min(1, Math.max(0, Math.min(t, duration - t) / transition))
  const weight = easeInOut(p)
  return { scale: 1 + gain * weight, weight }
}
