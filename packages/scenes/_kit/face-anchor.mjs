import { safeArea } from './safe-area.mjs'

export function headBox(face) {
  if (!face) return undefined
  return { x: face.cx - face.w * 0.7, y: face.cy - face.h * 1.1, width: face.w * 1.4, height: face.h * 1.6 }
}

export function placeByFace(face, { width, height, side, gap = 0.02, overlap = false }) {
  width = Math.min(width, 1 - safeArea.left - safeArea.right)
  height = Math.min(height, 1 - safeArea.top - safeArea.bottom)
  const head = headBox(face) ?? { x: 0.35, y: 0.28, width: 0.3, height: 0.18 }
  side ??= head.x + head.width / 2 >= 0.5 ? 'left' : 'right'
  const clamp = (value, low, high) => Math.max(low, Math.min(high, value))
  const edge = side === 'left' ? head.x - width - gap : head.x + head.width + gap
  const center = head.x + (head.width - width) / 2
  const x = side === 'above' || side === 'below' ? center : overlap
    ? (side === 'left' ? safeArea.left : 1 - safeArea.right - width) : edge
  const y = side === 'above' ? head.y - height - gap : side === 'below' ? head.y + head.height + gap
    : head.y + (head.height - height) / 2
  return {
    x: clamp(x, safeArea.left, 1 - safeArea.right - width),
    y: clamp(y, safeArea.top, 1 - safeArea.bottom - height),
    side, width, height,
  }
}
