import { easeInOut, easeOutCubic } from './ease.mjs'

export const clampUnit = (value) => Math.max(0, Math.min(1, value))
export const ramp = (t, duration, enter, exit) => clampUnit(t / enter) * clampUnit((duration - t) / exit)
export const insetProgress = (t, duration) => easeOutCubic(t / 0.35) * clampUnit((duration - t) / 0.3)
export const splitProgress = (t, duration, broll) =>
  easeOutCubic(t / (broll ? 0.3 : 0.38)) * clampUnit((duration - t) / (broll ? 0.2 : 0.25))

const gridGap = 33 / 2160
const gridMargin = 68 / 2160
export const profileGrid = {
  gap: gridGap, margin: gridMargin, tileWidth: (1 - 2 * gridMargin - 2 * gridGap) / 3,
  progress: (t) => easeInOut(t / 0.45),
}

export const wipeSlope = 0.22
export function wipeBoundary(progress) {
  return progress < 0.5 ? 1.05 - 0.95 * easeInOut(progress / 0.5)
    : 0.1 + 0.4 * easeInOut((progress - 0.5) / 0.4)
}

export function curveKeys(duration, filter, sample, count = 24) {
  return Array.from({ length: count + 1 }, (_, index) => {
    const p = index / count
    return { t: duration * p, filter, values: sample(p) }
  })
}
