import { back } from '../../_kit/ease.mjs'
import { countUp } from '../../_kit/numbers.mjs'
import { art, clamp, element, fade, ink, lines, scene } from '../../_kit/reel-text.mjs'

export function create(root, ctx) {
  const { text, total, label, count = 13, gap = 0.09 } = ctx.params
  if (ctx.params.part === 'front') {
    const plaque = art(root, ctx, { height: 160 })
    const pill = element(plaque.stage, { position: 'absolute', inset: '14% 5%', borderRadius: '2em', background: '#D97757' })
    const number = plaque.text(total, { x: 0.03, y: 0.08, width: 0.42, height: 0.82, size: 96, parent: pill })
    plaque.text(label, { x: 0.47, y: 0.08, width: 0.46, height: 0.82, size: 38, parent: pill })
    const start = count * gap + 0.1
    return scene((t) => {
      const elapsed = t - start
      number.firstElementChild.textContent = countUp(0, total, elapsed / 0.6)
      pill.style.opacity = String(clamp(elapsed / 0.08) * fade(ctx, t))
      pill.style.transform = `rotate(-3deg) scale(${0.6 + 0.4 * back(elapsed / 0.3)})`
    })
  }

  const wall = art(root, ctx, { height: 665, y: 0.245 })
  const items = lines(text, 24)
  const colors = ['#FFFFFF', '#181619', '#F6EEE2', '#FFD60A']
  const cards = Array.from({ length: count }, (_, i) => {
    const [headline, meta] = (items[i % items.length] ?? '').split('::')
    const color = i % colors.length === 1 ? 'white' : ink
    const x = 3 + 37 * ctx.random(i * 3)
    const y = 4 + 66 * ctx.random(i * 3 + 1)
    const card = element(wall.stage, { position: 'absolute', left: `${x}%`, top: `${y}%`, width: '58%', height: '26%',
      background: colors[i % colors.length], borderRadius: '5%', boxShadow: '0 4px 12px #0008' })
    wall.text(headline, { x: 0.04, width: 0.49, height: 0.15, y: 0.02, parent: card, color, align: 'left', size: 42, shadow: false })
    wall.text(`@내계정${meta ? ` · ${meta}` : ''}`, { x: 0.04, width: 0.49, height: 0.065, y: 0.18,
      parent: card, color, align: 'left', size: 25, shadow: false })
    for (const line of card.children) {
      line.style.left = '7%'
      line.style.width = '86%'
      line.style.top = `${parseFloat(line.style.top) / 0.26}%`
      line.style.height = `${parseFloat(line.style.height) / 0.26}%`
    }
    return { card, angle: 18 * ctx.random(i * 3 + 2) - 9 }
  })
  return scene((t) => cards.forEach(({ card, angle }, i) => {
    const elapsed = t - i * gap
    card.style.opacity = String(clamp(elapsed / 0.06) * fade(ctx, t))
    card.style.transform = `rotate(${angle}deg) scale(${0.55 + 0.45 * back(elapsed / 0.22)})`
  }))
}
