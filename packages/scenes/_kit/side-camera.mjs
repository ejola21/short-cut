import { easeInOut } from './ease.mjs'

const shoulder = [
  [0, 1, 0], [.30, 1.04, 0], [.46, 2, -.20], [.66, 2, -.20],
  [.76, 1.05, 0], [.87, 2, .20], [1, 2, .20],
]
const clamp = (value, min, max) => Math.max(min, Math.min(max, value))

export function shoulderCamera(face, progress, zoom = 2) {
  const index = shoulder.findIndex(([end], i) => i > 0 && progress <= end)
  const [start, from, left] = shoulder[index - 1]
  const [end, to, right] = shoulder[index]
  const p = easeInOut((progress - start) / (end - start))
  const scale = Math.min(zoom, from + (to - from) * p)
  return { scale, cx: (face?.cx ?? .5) + left + (right - left) * p, cy: face?.cy ?? .5 }
}

export function photoOnLeft(side, face) {
  return side ? side === 'left' : (face?.cx ?? .5) > .5
}

export function photoCamera(face, left, scale = 1.3) {
  const target = left ? .78 : .22
  return { scale, cx: (face?.cx ?? .5) + (.5 - target) / scale, cy: .5, fill: 'blur' }
}

export function faceAfterCamera(face, camera) {
  const { scale, fill } = camera
  const half = .5 / scale
  const origin = (coordinate) => (fill ? coordinate : clamp(coordinate, half, 1 - half)) - half
  return {
    cx: ((face?.cx ?? .5) - origin(camera.cx)) * scale,
    cy: ((face?.cy ?? .41) - origin(camera.cy)) * scale,
    w: (face?.w ?? .22) * scale,
  }
}
