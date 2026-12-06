import { entrance, fullBackground, panel } from '../../_kit/panel.mjs'

export function create(root, ctx) {
  fullBackground(root)
  const card = panel(root, ctx, { y: 0.42, height: 560, boxed: true })
  card.line(ctx.params.title ?? '오늘의 한 문장', { size: 112, height: 300 })
  const subtitle = card.line(ctx.params.subtitle ?? '일상에서 바로 쓰는 영어', { body: true, size: 63, height: 150 })
  subtitle.style.borderTop = '0.08em solid var(--sc-accent)'
  return { ready: Promise.resolve(), seek(t) { entrance(card.element, t) } }
}
