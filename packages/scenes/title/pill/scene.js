import { entrance, panel } from '../../_kit/panel.mjs'

export function create(root, ctx) {
  const title = panel(root, ctx, { y: 0.16, height: 150, width: 0.62, boxed: true, center: 0.44 })
  title.line(ctx.params.text ?? '오늘의 영어', { size: 58, height: 102 })
  return { ready: Promise.resolve(), seek(t) { entrance(title.element, t) } }
}
