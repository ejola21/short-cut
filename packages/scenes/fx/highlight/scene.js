import { panel } from '../../_kit/panel.mjs'

export function create(root, ctx) {
  const emphasis = panel(root, ctx, { y: 0.34, height: 385 })
  const line = emphasis.line(ctx.params.text ?? '한 문장만 기억해요.', { height: 290 })
  line.style.background = 'linear-gradient(var(--sc-accent), var(--sc-accent)) no-repeat left bottom / 0 0.15em'
  return {
    ready: Promise.resolve(),
    seek(t) { line.style.backgroundSize = `${Math.min(1, t / 0.48) * 100}% 0.15em` },
  }
}
