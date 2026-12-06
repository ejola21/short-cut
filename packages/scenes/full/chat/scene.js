import { fullBackground, panel } from '../../_kit/panel.mjs'

const defaults = [
  { at: 0.2, side: 'left', text: 'Would you like some tea?' },
  { at: 0.72, side: 'right', text: 'Yes, please!' },
  { at: 1.22, side: 'left', text: '여기 있어요. Here you go.' },
]

export function create(root, ctx) {
  fullBackground(root)
  const heading = panel(root, ctx, { y: 0.16, height: 155, boxed: true })
  heading.line(ctx.params.heading ?? '대화 연습', { size: 65, height: 112, accent: true })
  const messages = [...(ctx.params.messages ?? defaults)].sort((a, b) => a.at - b.at)
  const bubbles = messages.map(({ text, side }) => {
    const right = side === 'right'
    const bubble = panel(root, ctx, { height: 178, width: 0.63, center: right ? 0.55 : 0.35, boxed: true })
    bubble.element.style.backgroundColor = 'color-mix(in srgb, var(--sc-surface) 91%, var(--sc-accent))'
    bubble.element.style.borderInlineStart = right ? 'none' : '0.09em solid var(--sc-accent)'
    bubble.element.style.borderInlineEnd = right ? '0.09em solid var(--sc-accent)' : 'none'
    bubble.element.style.textAlign = right ? 'right' : 'left'
    bubble.line(text, { body: true, size: 56, height: 125, textWidth: ctx.size.width * 0.57 })
    return bubble.element
  })
  return {
    ready: Promise.resolve(),
    seek(t) {
      const next = messages.findIndex(({ at }) => at > t)
      const end = next === -1 ? messages.length : next
      const first = Math.max(0, end - 4)
      bubbles.forEach((bubble, index) => {
        bubble.style.display = index >= first && index < end ? 'grid' : 'none'
        bubble.style.top = `${29 + 12 * (index - first)}%`
      })
    },
  }
}
