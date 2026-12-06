import { createCard } from '../../_kit/card.mjs'

export function create(root, { params }) {
  return createCard(root, ({ text, panel, rule, header }) => {
    header('대화로 익히기')
    const step = Math.min(224, 954 / params.messages.length)
    params.messages.forEach(({ side, text: phrase }, index) => {
      const left = side === 'left'
      const x = left ? 78 : 230
      const y = 259 + index * step
      panel(x, y, 772, step - 23)
      rule(x + (left ? 20 : 704), y + 17, 48)
      text(phrase, x + 31, y + 24, 710, step - 60, { max: 58, min: 24, align: left ? 'left' : 'right' })
    })
  })
}
