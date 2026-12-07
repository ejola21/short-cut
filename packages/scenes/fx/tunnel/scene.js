import { easeOutCubic } from '../../_kit/ease.mjs'
import { clampUnit } from '../../_kit/grade-anim.mjs'
import { box, picture, readyImages } from '../../_kit/effect-view.mjs'

export function create(host, ctx) {
  const { width, height } = ctx.size
  const { ratio, speed, spin, mode, blur } = ctx.params
  const image = ctx.stills?.[0]
  if (!image) return { ready: Promise.resolve(), seek() {} }
  const soft = mode === 'soft'
  const layers = Array.from({ length: soft ? 1 : 6 }, () => {
    const node = box({ inset: '0', border: soft ? '' : `${Math.max(2, width / 120)}px solid white`,
      boxSizing: 'border-box', isolation: 'isolate' })
    node.append(picture(image, { position: 'absolute', inset: '0', zIndex: '-1' }))
    host.append(node)
    return node
  })
  return { ready: readyImages(host), seek(t) {
    if (soft) {
      const p = Math.sin(Math.PI * t / ctx.duration) ** 2
      layers[0].style.filter = `blur(${width * blur * p}px) brightness(${1 - 0.16 * p})`
      layers[0].style.opacity = String(p)
      return
    }
    const track = ctx.face(t)
    const x = (track?.cx ?? 0.5) * width
    const y = (track?.cy ?? 0.42) * height
    const k = easeOutCubic(t / 0.4) * clampUnit((ctx.duration - t) / 0.3)
    const z = (t * speed) % 1
    layers.forEach((node, index) => {
      const level = index + 1
      const scale = ratio ** (level - z * k)
      Object.assign(node.style, { transformOrigin: `${x}px ${y}px`, opacity: String(scale < 0.03 ? 0 : k),
        transform: `rotate(${-(level - z) * spin * k}deg) scale(${scale})` })
    })
  } }
}
