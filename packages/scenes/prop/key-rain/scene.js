import { safeArea } from '../../_kit/safe-area.mjs'
import { centered, fade, fittedLabel, frame, parts, seekView } from '../../_kit/ui.mjs'

export function create(root, ctx) {
  const plane = frame(root, ctx)
  const { width, height } = ctx.size
  const size = width * 0.1
  const words = parts(ctx.params.text, 16)
  const keys = Array.from({ length: words.length ? ctx.params.count : 0 }, (_, i) => {
    const cap = fittedLabel(plane, words[i % words.length], size * .36, size * 1.3, 1, {
      padding: '0 .25em .2em', minWidth: `${size}px`, height: `${size}px`, boxSizing: 'border-box',
      display: 'grid', placeItems: 'center', borderRadius: '.5em', background: '#f6f6f8', color: '#19191e',
      fontFamily: 'Pretendard', fontVariantNumeric: 'tabular-nums', boxShadow: 'inset 0 -.27em #bebec6, 0 .2em .45em #0006',
    })
    return { cap, x: .10 + .68 * ctx.random(i), drift: .45 + .4 * ctx.random(i + 30),
      start: ctx.random(i + 100) * Math.max(.1, ctx.duration - .8), angle: 50 * ctx.random(i + 200) - 25,
      spin: 120 * ctx.random(i + 300) - 60 }
  })
  const top = safeArea.top * height + size
  const bottom = (1 - safeArea.bottom) * height - size
  return seekView(root, (t) => keys.forEach(({ cap, x, drift, start, angle, spin }) => {
    const y = top + (t - start) * drift * height
    const enter = (y - top) / size
    const leave = (bottom - y) / size
    centered(cap, x * width, y, .75 + .35 * drift,
      angle + spin * (t - start), Math.max(0, Math.min(1, enter, leave)) * fade(t, ctx.duration))
  }))
}
