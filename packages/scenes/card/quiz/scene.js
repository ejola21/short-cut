import { createCard } from '../../_kit/card.mjs'

export function create(root, { params }) {
  return createCard(root, ({ text, panel, header }) => {
    header('표현 퀴즈')
    text(params.question, 78, 220, 924, 340, { max: 94, min: 45, display: true })
    params.choices.forEach((choice, index) => {
      const y = 612 + index * 148
      panel(78, y, 924, 126)
      text(String(index + 1), 109, y + 18, 80, 90, { max: 46, accent: true })
      text(choice, 194, y + 18, 770, 90, { max: 56, min: 22 })
    })
  })
}
