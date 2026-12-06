import { entrance, panel } from '../../_kit/panel.mjs'

export function create(root, ctx) {
  const comparison = panel(root, ctx, { boxed: true, height: 590 })
  const options = [['O', ctx.params.correct ?? 'I agree.', 'var(--sc-accent)'],
    ['X', ctx.params.incorrect ?? 'I am agree.', 'var(--sc-text)']]
  for (const [marker, value, color] of options) {
    const line = comparison.line(`${marker}  ${value}`, { size: 83, height: 224 })
    line.style.borderInlineStart = `0.13em solid ${color}`
  }
  return { ready: Promise.resolve(), seek(t) { entrance(comparison.element, t) } }
}
