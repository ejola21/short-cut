import { entrance, panel } from '../../_kit/panel.mjs'

export function create(root, ctx) {
  const card = panel(root, ctx, { boxed: true, height: 480 })
  card.line(ctx.params.expression ?? 'Take your time.', { size: 112, height: 245 })
  card.line(ctx.params.meaning ?? '천천히 하세요.', { body: true, size: 52, height: 120 })
  return { ready: Promise.resolve(), seek(t) { entrance(card.element, t) } }
}
