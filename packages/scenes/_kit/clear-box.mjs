import { safeArea } from './safe-area.mjs'

export function safeBounds({ width, height }) {
  return { x: width * safeArea.left, y: height * safeArea.top,
    width: width * (1 - safeArea.left - safeArea.right), height: height * (1 - safeArea.top - safeArea.bottom) }
}

export function headPixels(head, { width, height }) {
  if (!head) return undefined
  const gap = Math.max(2, width * .012)
  return { x: head.x * width - gap, y: head.y * height - gap,
    width: head.width * width + 2 * gap, height: head.height * height + 2 * gap }
}

const right = (box) => box.x + box.width
const bottom = (box) => box.y + box.height
const overlaps = (a, b) => a.x < right(b) - 1e-7 && right(a) > b.x + 1e-7 &&
  a.y < bottom(b) - 1e-7 && bottom(a) > b.y + 1e-7
const within = (value, low, high) => Math.max(low, Math.min(value, high))

export function fitClearBox(preferred, bounds, obstacles, minScale = .45) {
  for (let step = 20; step >= Math.ceil(20 * minScale); step--) {
    const scale = step / 20
    const width = preferred.width * scale, height = preferred.height * scale
    if (width > bounds.width || height > bounds.height) continue
    const xWant = preferred.x + (preferred.width - width) / 2
    const yWant = preferred.y + (preferred.height - height) / 2
    const xs = [xWant, bounds.x, right(bounds) - width, ...obstacles.flatMap((box) => [box.x - width, right(box)])]
    const ys = [yWant, bounds.y, bottom(bounds) - height, ...obstacles.flatMap((box) => [box.y - height, bottom(box)])]
    let best
    let bestDistance = Infinity
    for (const x of xs) for (const y of ys) {
      const box = { x: within(x, bounds.x, right(bounds) - width), y: within(y, bounds.y, bottom(bounds) - height),
        width, height, scale }
      const distance = Math.hypot(box.x - xWant, box.y - yWant)
      if (distance >= bestDistance || obstacles.some((other) => overlaps(box, other))) continue
      best = box
      bestDistance = distance
    }
    if (best) return best
  }
}
