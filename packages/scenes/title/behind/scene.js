import { entrance, panel } from '../../_kit/panel.mjs'
import { titleLook, titleText } from '../../_kit/title-look.mjs'

export function create(root, ctx) {
  const title = panel(root, ctx, { y: 0.42, height: 580, width: 0.86, boxed: false, center: 0.5 })
  const text = ctx.params.text ?? '한 문장'
  const line = title.line(titleText(text), { size: 228, height: 532 })
  line.style.wordBreak = 'keep-all'
  const animate = titleLook(title.element, line, text, ctx)
  return { ready: Promise.resolve(), seek(t) { if (animate) animate(t); else entrance(title.element, t) } }
}
