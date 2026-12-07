import { entrance, panel } from '../../_kit/panel.mjs'
import { titleLook, titleText } from '../../_kit/title-look.mjs'

export function create(root, ctx) {
  const title = panel(root, ctx, { y: 0.24, height: 350, width: 0.83, boxed: false })
  const text = ctx.params.text ?? '한 문장부터 시작해요'
  const line = title.line(titleText(text, ctx), { size: 116, height: 302 })
  const animate = titleLook(title.element, line, text, ctx)
  return { ready: Promise.resolve(), seek(t) { if (animate) animate(t); else entrance(title.element, t) } }
}
