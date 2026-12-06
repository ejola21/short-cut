import { entrance, panel } from '../../_kit/panel.mjs'

export function create(root, ctx) {
  const title = panel(root, ctx, { y: 0.42, height: 580, width: 0.86, boxed: false, center: 0.5 })
  title.line(ctx.params.text ?? '한 문장', { size: 228, height: 532 })
  return { ready: Promise.resolve(), seek(t) { entrance(title.element, t) } }
}
