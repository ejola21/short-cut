import { entrance, panel } from '../../_kit/panel.mjs'
import { titleLook, titleText } from '../../_kit/title-look.mjs'

export function create(root, ctx) {
  const title = panel(root, ctx, { y: 0.16, height: 150, width: 0.62, boxed: true })
  const text = ctx.params.text ?? '오늘의 영어'
  const line = title.line(titleText(text, ctx), { size: 58, height: 102 })
  const animate = titleLook(title.element, line, text, ctx, { boxed: true })
  return {
    ready: Promise.resolve(),
    seek(t) {
      if (animate) animate(t)
      else entrance(title.element, t, Math.min(0.42, ctx.duration / 2))
      const fade = Math.min(0.2, ctx.duration / 2)
      const opacity = Math.min(Number(title.element.style.opacity), Math.max(0, (ctx.duration - t) / fade))
      title.element.style.opacity = String(opacity)
    },
  }
}
