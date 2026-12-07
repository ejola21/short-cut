import { easeOutCubic } from '../../_kit/ease.mjs'
import { art, clamp, cream, drawing, element, fade, hand, lines, mono, scene, serif, svg, yellow } from '../../_kit/reel-text.mjs'
import { originalFont } from '../../_kit/user-fonts.mjs'

export function create(root, ctx) {
  const { text, issue, lines: copy, right, sub, look = 'star', color } = ctx.params
  const classic = look !== 'star'
  const editorial = look === 'editorial'
  const vogue = look === 'vogue'
  const accent = editorial ? '#A8465E' : vogue ? color ?? '#F7C92E' : yellow
  if (ctx.params.part !== 'front') {
    const cover = art(root, ctx, { height: 455, y: 0.198 })
    const masthead = cover.text(String(text ?? '').toUpperCase(), { y: 0.06, height: classic ? 0.73 : 0.87,
      size: 401, color: color ?? '#E82434', family: originalFont(ctx, 'title.magazine', 'text', classic ? serif : undefined),
      weight: classic ? 900 : 800, shadow: false })
    const subtitle = sub && classic ? cover.text(sub, { y: 0.8, height: 0.16, size: 36, color: editorial ? '#1A1416' : 'white' }) : null
    return scene((t) => {
      const progress = easeOutCubic(t / 0.35)
      masthead.style.transform = classic ? `scale(${1.04 - 0.04 * easeOutCubic(t / 0.5)})` : `translateY(${(progress - 1) * 85}%)`
      cover.stage.style.opacity = String(progress * clamp((ctx.duration - t) / 0.2))
      if (subtitle) subtitle.style.opacity = String(progress)
    })
  }
  const cover = art(root, ctx, { height: 385, y: 0.687 })
  if (editorial) {
    element(cover.stage, { position: 'absolute', inset: 0, background: 'linear-gradient(180deg,#FCF4EC15 0%,#FCF4ECE6 36%)',
      borderBottom: '2px solid #1A1416' })
  }
  const rows = lines(copy, 5)
  const side = classic ? lines(right, 5) : []
  const issueLine = cover.text(issue, { x: 0.025, width: 0.95, height: 0.12, size: 27, family: mono, color: editorial ? '#1A1416' : 'white',
    align: classic ? 'left' : 'center' })
  const start = 0.15
  const step = 0.69 / Math.max(3, rows.length)
  const stories = rows.map((row, i) => {
    const feature = i === (classic ? 1 : 0)
    return cover.text(row, { x: 0.025, width: classic && !feature ? 0.54 : 0.9,
      y: start + i * step, height: step, size: feature ? vogue ? 114 : 92 : 49,
      family: vogue && feature ? hand : feature || classic ? serif : undefined,
      color: feature ? accent : editorial ? '#1A1416' : 'white', align: 'left', shadow: !editorial })
  })
  side.forEach((row, i) => cover.text(row, { x: 0.59, width: 0.38, y: 0.23 + i * 0.11, height: 0.1, size: 32,
    color: editorial ? '#1A1416' : cream, align: 'right', shadow: !editorial }))
  const codes = drawing(cover.stage)
  if (vogue) codes.style.transform = 'translateX(-77%)'
  if (editorial) codes.style.display = 'none'
  svg(codes, 'rect', { x: 79, y: 77, width: 20, height: 22, fill: 'white' })
  for (let x = 80, i = 0; x < 98; i++) {
    const width = [0.36, 0.4, 0.69, 0.32, 0.88][i % 5]
    svg(codes, 'rect', { x, y: 78.5, width, height: 15, fill: '#111' })
    x += width + [0.34, 0.56, 0.27][i % 3]
  }
  return scene((t) => {
    cover.stage.style.opacity = String(fade(ctx, t, 0.35))
    issueLine.style.opacity = String(easeOutCubic(t / 0.35))
    stories.forEach((story, i) => {
      const hero = vogue && i === 1
      const progress = easeOutCubic((t - (hero ? 0.55 : 0.15 + 0.08 * i)) / 0.3)
      story.style.transform = hero ? `rotate(-5deg) scale(${0.9 + 0.1 * progress})` : `translateX(${(progress - 1) * 9}%)`
      story.style.opacity = String(progress)
    })
  })
}
