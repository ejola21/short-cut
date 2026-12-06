import { createCard } from '../../_kit/card.mjs'
import { comparisonColors, comparisonIcon } from '../../_kit/compare.mjs'

export function create(root, { params }) {
  return createCard(root, ({ text, panel, block, header }) => {
    const { surface, right, wrong, text: white, wrongOpacity } = comparisonColors
    header('헷갈리는 표현 비교')
    for (const [index, example] of [params.bad, params.good].entries()) {
      const y = 245 + index * 342
      const correct = index === 1
      const color = correct ? right : wrong
      panel(78, y, 924, 302, { background: surface, boxSizing: 'border-box', border: `4px solid ${color}` })
      const { svg } = comparisonIcon(correct)
      block(114, y + 40, 52, 52).append(svg)
      text(correct ? '이렇게 말해요' : '이 뜻이라면 어색해요', 185, y + 31, 782, 72, { max: 31, min: 20, color })
      text(example, 114, y + 120, 850, 150, { max: 84, min: 40, display: correct, color: white,
        weight: correct ? 700 : 400, opacity: correct ? 1 : wrongOpacity, strike: correct ? undefined : wrong })
    }
    text(params.note, 78, 962, 924, 252, { max: 55, min: 27 })
  })
}
