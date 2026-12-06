import { entrance, panel } from '../../_kit/panel.mjs'

export function create(root, ctx) {
  const quiz = panel(root, ctx, { boxed: true, height: 570 })
  quiz.line(ctx.params.question ?? '“천천히 하세요”를 영어로?', { body: true, height: 234 })
  const answer = quiz.line(ctx.params.answer ?? 'Take your time.', { accent: true, size: 86, height: 230 })
  const reveal = ctx.params.revealAt ?? 1.3
  return {
    ready: Promise.resolve(),
    seek(t) {
      entrance(quiz.element, t)
      answer.style.visibility = t >= reveal ? 'visible' : 'hidden'
    },
  }
}
