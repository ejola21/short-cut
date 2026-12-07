import { easeInOut } from '../../_kit/ease.mjs'
import { art, clamp, cream, element, ink, lines, mono, scene } from '../../_kit/reel-text.mjs'

export function create(root, ctx) {
  const rows = lines(ctx.params.text)
  const receipt = art(root, ctx, { width: 670, height: Math.max(130, 79 + 46 * rows.length), y: 0.17, side: 'above' })
  const paper = element(receipt.stage, { position: 'absolute', inset: '6% 9% 0', background: cream })
  const step = 0.83 / Math.max(1, rows.length + 1)
  for (const [i, row] of rows.entries()) {
    const y = 0.09 + (i + (i === rows.length - 1 ? 1 : 0)) * step
    if (i === rows.length - 1) element(paper, { position: 'absolute', left: '8%', right: '8%', top: `${(y / 0.94 - step / 2) * 100}%`, borderTop: '1px dashed #555' })
    receipt.text(row, { x: 0.08, y: y / 0.94, width: 0.84, height: step / 0.94, parent: paper,
      family: mono, size: 32, align: 'left', color: ink, shadow: false })
  }
  const slot = element(receipt.stage, { position: 'absolute', inset: '0 0 auto', height: '11%', background: '#1E1E22',
    border: '2px solid #5A5A60', borderRadius: '2em', boxShadow: '0 3px 8px #0008' })
  const teeth = Array.from({ length: 41 }, (_, i) => [i * 2.5, i % 2 ? 100 : 95]).reverse()
  return scene((t) => {
    const opacity = clamp((ctx.duration - t) / 0.25)
    const progress = easeInOut(t / (ctx.duration * 0.75))
    paper.style.opacity = String(opacity)
    paper.style.clipPath = `polygon(0 0,100% 0,${teeth.map(([x, y]) => `${x}% ${y * progress}%`).join(',')})`
    slot.style.opacity = String(opacity * clamp(t / 0.15))
  })
}
