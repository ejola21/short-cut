import { bottom, entrance, panel } from '../../_kit/panel.mjs'

export function create(root, ctx) {
  const follow = panel(root, ctx, { y: bottom, height: 330, boxed: true })
  const pointer = follow.line('☞', { accent: true, size: 83, height: 108 })
  follow.line(ctx.params.text ?? '팔로우하고 함께 연습해요', { body: true, height: 145 })
  return {
    ready: Promise.resolve(),
    seek(t) {
      entrance(follow.element, t)
      const offset = Math.sin(Math.min(1, t / 0.65) * Math.PI) * -0.2
      pointer.style.transform = `translateX(${offset}em)`
    },
  }
}
