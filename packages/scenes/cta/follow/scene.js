import { bottom, entrance, panel } from '../../_kit/panel.mjs'
import { followCard } from './profile-card.mjs'

export function create(root, ctx) {
  if (ctx.params.look === 'card') return followCard(root, ctx)
  const follow = panel(root, ctx, { y: bottom, height: 330, boxed: true })
  const pointer = document.createElement('div')
  pointer.style.color = 'var(--sc-accent)'
  pointer.innerHTML = `<svg aria-hidden="true" viewBox="0 0 48 48" width="1.12em" height="1.12em" style="display:block;margin:auto">
    <path d="M10 25h8V10a3 3 0 0 1 6 0v12h3a3 3 0 0 1 3 2h3a3 3 0 0 1 3 3h2a3 3 0 0 1 3 3v3c0 6-4 10-10 10h-5c-4 0-7-2-10-5l-8-8a3 3 0 0 1 2-5z"
      fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>
    <path d="M21 2v1m-8 4 1 1m14-1-1 1" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>
  </svg>`
  follow.element.append(pointer)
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
