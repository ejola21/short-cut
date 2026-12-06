import { createCard } from '../../_kit/card.mjs'

export function create(root, { params }) {
  return createCard(root, ({ text, panel, icon, header }) => {
    header('헷갈리는 표현 비교')
    for (const [index, example] of [params.good, params.bad].entries()) {
      const y = 245 + index * 342
      panel(78, y, 924, 302)
      icon(index ? 'cross' : 'check', 114, y + 40, 52)
      text(index ? '이 뜻이라면 어색해요' : '이렇게 말해요', 185, y + 31, 782, 72, { max: 31, min: 20, accent: true })
      text(example, 114, y + 120, 850, 150, { max: 84, min: 40, display: true })
    }
    text(params.note, 78, 962, 924, 252, { max: 55, min: 27 })
  })
}
