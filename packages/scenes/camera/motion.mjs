const maxZoomPerSecond = 0.15
const easePeakSlope = 1.5

export function motion(params, duration, t) {
  const ramp = params.rampSec ?? 0.6
  if (duration < 2 * ramp) return { scale: 1, weight: 0 }
  const gain = Math.min((params.scale ?? 1.5) - 1, maxZoomPerSecond * duration / (2 * easePeakSlope))
  const transition = Math.max(ramp, gain * easePeakSlope / maxZoomPerSecond)
  const p = Math.min(1, Math.max(0, Math.min(t, duration - t) / transition))
  const weight = p * p * (3 - 2 * p)
  return { scale: 1 + gain * weight, weight }
}
