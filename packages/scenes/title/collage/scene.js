import { easeOutCubic } from '../../_kit/ease.mjs'
import { art, background, clamp, element, fade, lines, mono, red, scene } from '../../_kit/reel-text.mjs'

export function create(root, ctx) {
  const { text, lines: copy, tag, color = red } = ctx.params
  if (ctx.params.part !== 'front') {
    const dim = ctx.measureInk || ctx.layer === 'front' ? null : background(root, 'radial-gradient(ellipse at 50% 42%,#0006,#000a)', ctx)
    const poster = art(root, ctx, { height: 410, side: 'above', y: 0.24 })
    poster.text(text, { size: 480, color })
    return scene((t) => {
      if (dim) dim.style.opacity = String(clamp(t / 0.15))
      poster.stage.style.transform = `scale(${1.12 - 0.12 * easeOutCubic(t / 0.4)})`
      poster.stage.style.opacity = String(fade(ctx, t))
    })
  }
  const poster = art(root, ctx, { height: 390 })
  const rows = lines(copy, 5)
  const label = poster.text(tag, { x: 0.065, width: 0.89, height: 0.14, size: 29, family: mono, color, align: 'left' })
  const dot = element(poster.stage, { position: 'absolute', left: '2.5%', top: '5.5%', width: '2%', aspectRatio: '1',
    background: color, borderRadius: '50%' })
  const step = 0.84 / Math.max(3, rows.length)
  const stories = rows.map((row, i) => poster.text(row, { x: 0.025, width: 0.95, y: 0.16 + i * step, height: step,
    size: 136, color: i === 1 ? color : 'white', align: 'left' }))
  return scene((t) => {
    poster.stage.style.opacity = String(fade(ctx, t, 0.15))
    dot.style.opacity = Math.floor(t * 2.5) % 2 === 0 ? '1' : '0.35'
    stories.forEach((story, i) => {
      const progress = clamp((t - 0.18 - 0.13 * i) / 0.16)
      story.style.opacity = String(progress)
      story.style.transformOrigin = 'left center'
      story.style.transform = `scale(${1.4 - 0.4 * easeOutCubic(progress)})`
    })
  })
}
