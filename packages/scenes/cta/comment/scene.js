import { bottom, entrance, panel } from '../../_kit/panel.mjs'
import { commentSheet } from './sheet.mjs'

export function create(root, ctx) {
  if (ctx.params.look === 'sheet') return commentSheet(root, ctx)
  const comment = panel(root, ctx, { y: bottom, height: 330, boxed: true })
  comment.line(ctx.params.prompt ?? '댓글에 남겨 주세요', { body: true, size: 58, height: 106 })
  const keyword = comment.line(ctx.params.keyword ?? '연습', { accent: true, size: 98, height: 153 })
  keyword.style.borderBottom = '0.08em solid var(--sc-accent)'
  return { ready: Promise.resolve(), seek(t) { entrance(comment.element, t) } }
}
