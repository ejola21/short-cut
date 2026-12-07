import { art, background, clamp, element, fade, glyphSpans, lines, mono, scene } from '../../_kit/reel-text.mjs'
import { originalFont } from '../../_kit/user-fonts.mjs'

export function create(root, ctx) {
  const { text, look = 'led', color, speed = 14 } = ctx.params
  const led = look === 'led'
  const dim = led && !ctx.measureInk && ctx.layer !== 'front' ? background(root, '#000A', ctx) : null
  const sign = art(root, ctx, { height: led ? 315 : 250, width: led ? 800 : 720, y: 0.2, side: 'above' })
  if (led) {
    element(sign.stage, { position: 'absolute', inset: '4% 1%', background: '#14130E', borderRadius: '8%',
      border: '3px solid #363124', boxShadow: '0 4px 18px #000a' })
  }
  const word = sign.text(lines(text, 5).join('\n'), { x: 0.06, width: 0.88, y: 0.08, height: 0.84,
    size: led ? 86 : 118, family: originalFont(ctx, 'title.sign', 'text', led ? mono : undefined),
    color: color ?? (led ? '#FFB030' : '#FF50B4'), shadow: false })
  word.style.textShadow = led ? `0 0 .15em ${word.style.color}` : `0 0 .06em white, 0 0 .16em ${word.style.color}, 0 0 .32em ${word.style.color}`
  const glyphs = led ? [...word.children].flatMap(glyphSpans) : []
  if (led) word.style.maskImage = 'radial-gradient(circle at center,#000 53%,transparent 57%)'
  if (led) word.style.maskSize = `${Math.max(2, 5 * sign.unit)}px ${Math.max(2, 5 * sign.unit)}px`
  return scene((t) => {
    if (dim) dim.style.opacity = String(fade(ctx, t, 0.2))
    const flicker = !led && t <= 0.9 && Math.floor(t * 23) % 3 === 0 ? 0.2 : 1
    sign.stage.style.opacity = String(fade(ctx, t, led ? 0.2 : 0.3) * flicker)
    glyphs.forEach((glyph, i) => { glyph.style.visibility = i < Math.floor(clamp(t / 0.22) * t * speed) ? 'visible' : 'hidden' })
  })
}
