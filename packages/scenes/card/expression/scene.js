import { createCard } from '../../_kit/card.mjs'

export function create(root, { params }) {
  return createCard(root, ({ text, panel, header }) => {
    header('표현과 뜻')
    text(params.phrase, 78, 250, 924, 332, { max: 124, min: 48, display: true })
    text(params.meaning, 78, 592, 924, 160, { max: 64 })
    panel(78, 825, 924, 380)
    text('예문', 114, 853, 850, 55, { max: 32, min: 20, accent: true })
    text(params.example, 114, 920, 850, 130, { max: 55, min: 30 })
    text(params.exampleMeaning, 114, 1066, 850, 96, { max: 39, min: 25 })
  })
}
