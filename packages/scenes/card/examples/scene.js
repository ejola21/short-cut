import { createCard } from '../../_kit/card.mjs'

export function create(root, { params }) {
  return createCard(root, ({ text, rule, header }) => {
    header('예문 모음')
    text(params.heading, 78, 222, 924, 208, { max: 79, min: 40, display: true })
    const step = Math.min(286, 762 / params.sentences.length)
    params.sentences.forEach(({ english, meaning }, index) => {
      const y = 475 + index * step
      rule(78, y, 924)
      text(english, 78, y + 18, 924, step * 0.48, { max: 61, min: 28 })
      text(meaning, 78, y + step * 0.59, 924, step * 0.30, { max: 43, min: 23 })
    })
  })
}
