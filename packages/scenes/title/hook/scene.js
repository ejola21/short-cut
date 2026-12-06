import { entrance, panel } from '../../_kit/panel.mjs'

export function create(root, ctx) {
  const title = panel(root, ctx, { y: 0.24, height: 350, width: 0.83, boxed: false, center: 0.44 })
  title.line(ctx.params.text ?? '한 문장부터 시작해요', { size: 116, height: 302 })
  return { ready: Promise.resolve(), seek(t) { entrance(title.element, t) } }
}
