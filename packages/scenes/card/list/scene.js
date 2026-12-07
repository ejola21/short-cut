import { createCard } from '../../_kit/card.mjs'
import { createGalleryCard } from '../../_kit/card-gallery.mjs'

export function create(root, context) {
  const { params, cardGallery } = context
  if (cardGallery) return createGalleryCard(root, context, 'list')
  return createCard(root, ({ text, rule, header }) => {
    header('단계별 연습')
    text(params.heading, 78, 219, 924, 214, { max: 78, min: 40, display: true })
    params.items.forEach((item, index) => {
      const y = 485 + index * 144
      rule(78, y, 924)
      text(String(index + 1), 90, y + 12, 76, 105, { max: 48, accent: true })
      text(item, 177, y + 12, 817, 105, { max: 58, min: 26 })
    })
  })
}
