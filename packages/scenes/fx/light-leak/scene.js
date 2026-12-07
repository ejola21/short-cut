import { easeInOut } from '../../_kit/ease.mjs'
import { box, pct } from '../../_kit/effect-view.mjs'
import { ramp } from '../../_kit/grade-anim.mjs'

export function create(host, ctx) {
  const light = box({ inset: '0' })
  host.append(light)
  return { ready: Promise.resolve(), seek(t) {
    const x = pct(1.15 - 0.6 * easeInOut(t / ctx.duration))
    const color = ctx.params.color
    light.style.background = `radial-gradient(ellipse 55% 60% at ${x} 20%, ${color} 0%, ${color}bf 50%, transparent 100%)`
    light.style.opacity = String(0.55 * ramp(t, ctx.duration, 0.4, 0.3))
  } }
}
