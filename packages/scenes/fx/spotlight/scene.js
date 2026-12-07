import { easeOutCubic } from '../../_kit/ease.mjs'
import { ramp } from '../../_kit/grade-anim.mjs'
import { box, label, fitLabel, pct, readyImages } from '../../_kit/effect-view.mjs'
import { randomAt } from '../../_kit/rng.mjs'
import { safeArea } from '../../_kit/safe-area.mjs'

export function create(host, ctx) {
  const { mode, part, text, color, size } = ctx.params
  const sparkle = mode === 'sparkle'
  const halo = mode === 'halo'
  const gold = color ?? (sparkle ? '#ffbe80' : halo ? '#ffc878' : '#ffb7a5')
  const { width, height } = ctx.size
  const dark = box({ inset: '0' })
  const rays = box({ inset: '0', maskImage: 'radial-gradient(ellipse at center,#000 4%,transparent 59%)' })
  const available = 1 - safeArea.left - safeArea.right
  const word = label(text, { width: ctx.layout ? '100%' : pct(available),
    left: ctx.layout ? '0' : pct(safeArea.left), top: '50%', textAlign: 'center',
    color: gold, textShadow: `0 .04em .12em ${gold}90, 0 .06em .15em #0008`, translate: '0 -50%',
    ...(sparkle && { fontStyle: 'italic' }) })
  if (part === 'light') host.append(dark, ...(sparkle ? [rays] : []))
  if (part === 'word') host.append(word)
  const stars = sparkle ? Array.from({ length: 48 }, (_, index) => {
    const rnd = (slot) => randomAt(9, index * 6 + slot)
    if ((rnd(5) < 0.35) !== (part === 'front') || part === 'word') return undefined
    const x = 0.04 + rnd(0) * 0.92
    const y = 0.07 + rnd(1) * 0.55
    const diameter = (0.025 + rnd(2) * 0.045) * width
    const phase = rnd(3) * 6.3
    const speed = 5 + rnd(4) * 4
    const node = box({ left: pct(x), top: pct(y), width: `${diameter}px`, height: `${diameter}px`,
      clipPath: 'polygon(50% 0,58% 42%,100% 50%,58% 58%,50% 100%,42% 58%,0 50%,42% 42%)',
      translate: '-50% -50%', background: '#fff4de' })
    host.append(node)
    return { node, phase, speed }
  }).filter(Boolean) : []
  return { ready: part === 'word' ? Promise.all([readyImages(host),
    fitLabel(word, text, width * (ctx.layout?.width ?? available) * 0.92, height * (ctx.layout?.height ?? 0.16) * 0.9,
      'Noto Serif KR', width * (sparkle ? 0.36 : 0.32), 900)]) : Promise.resolve(),
  seek(t) {
    const face = ctx.face(t) ?? { cx: 0.5, cy: 0.42, w: 0.18 }
    const k = ramp(t, ctx.duration, halo ? 0.4 : sparkle ? 0.25 : 0.3, sparkle ? 0.2 : halo ? 0.3 : 0.25)
    const ox = pct(face.cx)
    const top = face.cy - face.w * 1.1 * width / height
    if (part === 'light') {
      const oy = pct(halo ? face.cy - face.w * 0.3 * width / height : face.cy + (sparkle ? 0.15 : 0.2))
      dark.style.background = halo
        ? `radial-gradient(circle ${face.w * size * width}px at ${ox} ${oy},${gold}dd 0%, #32251d90 50%, #0008 100%)`
        : `radial-gradient(ellipse ${sparkle ? 55 : 50}% ${sparkle ? 50 : 46}% at ${ox} ${oy}, #000000${sparkle ? '9e' : '59'}, #000000${sparkle ? 'eb' : 'cc'})`
      dark.style.opacity = String(k)
      const light = `${ox} ${pct(top)}`
      if (sparkle) {
        rays.style.background = `repeating-conic-gradient(from ${t * 8}deg at ${light}, ${gold}46 0deg, transparent 9deg, ${gold}46 22.5deg)`
        rays.style.maskImage = `radial-gradient(ellipse at ${light},#000 3%,transparent 57%)`
        rays.style.opacity = String(k)
      }
    }
    if (part === 'word') {
      if (!ctx.layout) {
        const inset = word.offsetHeight / (2 * height)
        word.style.top = pct(Math.max(safeArea.top + inset, top))
      }
      word.style.opacity = String(k)
      word.style.scale = String(sparkle ? 1.08 - 0.08 * easeOutCubic(t / 0.5) : 1)
    }
    for (const { node, phase, speed } of stars) {
      const alpha = Math.max(0, Math.sin(phase + t * speed)) ** 2 * k
      Object.assign(node.style, { opacity: String(alpha), scale: String(0.45 + 0.75 * alpha),
        rotate: `${t * 40 + phase * 30}deg` })
    }
  } }
}
