import { createCard } from '../../_kit/card.mjs'

export function create(root, { params }) {
  return createCard(root, ({ text, panel, icon, header }) => {
    header('정답과 해설')
    icon('check', 78, 245, 68)
    text(params.answer, 78, 347, 924, 326, { max: 109, min: 48, display: true })
    panel(78, 736, 924, 455)
    text(params.explanation, 118, 780, 844, 369, { max: 62, min: 31 })
  })
}
