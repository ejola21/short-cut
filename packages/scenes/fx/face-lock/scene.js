import { easeOutCubic, motion } from '../../_kit/ease.mjs'
import { ramp } from '../../_kit/grade-anim.mjs'
import { box, label, fitLabel, pct, readyImages } from '../../_kit/effect-view.mjs'

export function create(host, ctx) {
  if (ctx.params.part === 'tag') return createTag(host, ctx)
  const frame = box({ transform: 'translate(-50%, -50%)', filter: 'drop-shadow(0 2px 4px #0009)' })
  const weight = Math.max(2, ctx.size.width * 0.005)
  for (const y of ['top', 'bottom']) for (const x of ['left', 'right']) {
    frame.append(box({ [x]: '0', [y]: '0', width: '18%', height: '15%',
      [`border${x === 'left' ? 'Left' : 'Right'}`]: `${weight}px solid white`,
      [`border${y === 'top' ? 'Top' : 'Bottom'}`]: `${weight}px solid white` }))
  }
  host.append(frame)
  return { ready: Promise.resolve(), seek(t) {
    const face = ctx.face(t) ?? { cx: 0.5, cy: 0.42, w: 0.18, h: 0.11 }
    const { scale, weight } = motion({ scale: ctx.params.scale, rampSec: 0.6 }, ctx.duration, t)
    const half = 0.5 / scale
    const center = (at) => Math.max(half, Math.min(1 - half, 0.5 + (at - 0.5) * weight))
    const cx = 0.5 + (face.cx - center(face.cx)) * scale
    const cy = 0.5 + (face.cy - center(face.cy)) * scale
    const width = face.w * scale * 1.7 * (1 + 0.6 * (1 - easeOutCubic(t / 0.22)))
    const height = width * 1.25 * ctx.size.width / ctx.size.height
    Object.assign(frame.style, { left: pct(cx), top: pct(cy), width: pct(width), height: pct(height),
      opacity: String(ramp(t, ctx.duration, 0.12, 0.2)) })
  } }
}

function createTag(host, ctx) {
  const { size, layout, duration, params: { text } } = ctx
  const tag = label(text, { width: '28%', left: '36%', top: '50%', translate: '0 -50%',
    padding: '.28em .4em', background: '#fffffff0', color: '#141416', borderRadius: '2em',
    textAlign: 'center', boxSizing: 'border-box' })
  host.append(tag)
  return { ready: Promise.all([readyImages(host), fitLabel(tag, text, size.width * (layout?.width ?? 0.76) * 0.25,
    size.height * (layout?.height ?? 0.054) * 0.7, 'Galmuri11', size.width * 0.022)]), seek(t) {
    tag.style.opacity = String(ramp(t - 0.15, duration - 0.15, 0.15, 0.2))
  } }
}
