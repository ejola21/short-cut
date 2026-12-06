export const safeArea = Object.freeze({ top: 0.08, bottom: 0.20, left: 0.12, right: 0.12 })

export function applySafeArea(style) {
  for (const [side, ratio] of Object.entries(safeArea)) style.setProperty(`--sc-safe-${side}`, `${ratio * 100}%`)
}

export function captionAnchor(face, margin) {
  const lower = Math.min(0.83, 1 - safeArea.bottom - margin)
  const upper = Math.max(0.16, safeArea.top + margin)
  return [lower, upper, 0.5].find((candidate) => !face || Math.abs(face.cy - candidate) >= face.h / 2 + margin)
}
