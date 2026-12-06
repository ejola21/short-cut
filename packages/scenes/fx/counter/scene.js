import { panel } from '../../_kit/panel.mjs'

export function create(root, ctx) {
  const counter = panel(root, ctx, { height: 550 })
  const from = ctx.params.from ?? 0
  const to = ctx.params.to ?? 12
  const widest = String(from).length > String(to).length ? from : to
  const number = counter.line(String(widest), { size: 208, height: 270 })
  counter.line(ctx.params.label ?? '연습 횟수', { body: true, size: 64, height: 150 })
  return {
    ready: Promise.resolve(),
    seek(t) {
      const phase = Math.min(1, t / Math.max(0.01, ctx.duration * 0.65))
      number.textContent = String(Math.round(from + (to - from) * phase))
    },
  }
}
