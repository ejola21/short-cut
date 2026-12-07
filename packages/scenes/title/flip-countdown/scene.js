import { back } from '../../_kit/ease.mjs'
import { art, clamp, cream, element, fade, scene } from '../../_kit/reel-text.mjs'
import { originalFont } from '../../_kit/user-fonts.mjs'

export function create(root, ctx) {
  const clock = art(root, ctx, { width: 324, height: 410, y: 0.22, side: 'above' })
  const face = element(clock.stage, { position: 'absolute', inset: '3%', background: '#1E1E22',
    borderRadius: '12%', overflow: 'hidden', boxShadow: '0 4px 12px #0009' })
  const digit = () => clock.text('00', { parent: face, size: 254, color: cream, shadow: false,
    family: originalFont(ctx, 'title.flip-countdown', 'digits') })
  const top = digit(), bottom = digit(), flap = digit()
  element(face, { position: 'absolute', left: 0, right: 0, top: '50%', height: '1%', background: 'black' })
  const count = ctx.params.from ?? 3
  const segment = ctx.duration / count
  const write = (node, value) => { node.firstElementChild.textContent = value }
  top.style.clipPath = 'inset(0 0 50%)'
  bottom.style.clipPath = 'inset(50% 0 0)'
  return scene((t) => {
    const index = Math.min(count - 1, Math.floor(t / segment))
    const phase = index ? clamp((t - index * segment) / 0.3) : 1
    const number = count - index
    write(top, number)
    write(bottom, phase < 1 ? number + 1 : number)
    write(flap, phase < 0.5 ? number + 1 : number)
    flap.style.clipPath = phase < 0.5 ? 'inset(0 0 50%)' : 'inset(50% 0 0)'
    flap.style.transform = `scaleY(${Math.abs(1 - 2 * phase)})`
    flap.style.visibility = phase < 1 ? 'visible' : 'hidden'
    clock.stage.style.transform = `scale(${0.7 + 0.3 * back(t / 0.3)})`
    clock.stage.style.opacity = String(fade(ctx, t, 0.08))
  })
}
