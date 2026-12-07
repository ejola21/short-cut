import { back, easeOutCubic } from '../../_kit/ease.mjs'
import { clamp, facePixels, fade, frame, seekView } from '../../_kit/ui.mjs'
import { reelPainter } from '../../_kit/reel-photos.mjs'

/* 릴리컷 0.2.7의 고정 난수(seed 7)로 정한 가로 간격, 세로 위치, 기울기. */
const pilePositions = [
  [.387488, .194240, -6.324], [-.247765, .079720, .104], [-.180627, .202179, -3.631],
  [.174187, .252254, 6.264], [-.298505, .194871, 6.668], [-.293600, .105279, -1.132],
  [-.297019, .250488, 2.548], [-.299584, .277231, -1.786], [-.295448, .270463, -.050],
  [.346535, .218305, 5.928], [.231944, .330089, 2.786], [-.179645, .162085, -.068],
  [.335067, .157899, 6.722], [-.282864, .116087, -2.211], [.261208, .387087, -5.913],
  [.241629, .179061, -.047],
]

export function create(root, ctx) {
  const plane = frame(root, ctx)
  const { width, height } = ctx.size
  const { look, size, count } = ctx.params
  const fan = look === 'fan'
  const total = fan ? count : Math.min(16, Math.max(4, Math.floor(ctx.duration / .22)))
  const initial = facePixels(ctx, 0)
  const cw = width * (fan ? .15 : size)
  const cards = reelPainter(plane, ctx, total, cw, cw * (fan ? .05 : .07))
  return seekView(root, (t) => {
    const face = facePixels(ctx, t)
    cards.clear()
    for (let i = 0; i < total; i++) {
      const age = t - i * (fan ? .055 : .22)
      if (age < 0) break
      if (fan) {
        const theta = -95 + (33 + 124 * i / Math.max(1, total - 1)) * easeOutCubic(age / .3)
        const direction = theta * Math.PI / 180
        cards.draw(i, face.x + face.w * 2.15 * Math.sin(direction), face.y + face.w * (.1 - 2.15 * Math.cos(direction)),
          1, -theta, fade(t, ctx.duration))
      } else {
        const [offset, y, angle] = pilePositions[i]
        const x = clamp(initial.x / width + offset, .12, .88)
        cards.draw(i, x * width, y * height, .6 + .4 * back(age / .25), -angle, fade(age, ctx.duration - i * .22, .08))
      }
    }
  })
}
