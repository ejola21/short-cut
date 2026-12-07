import { createCard } from '../../_kit/card.mjs'
import { createGalleryCard } from '../../_kit/card-gallery.mjs'

export function create(root, context) {
  const { params, cardGallery } = context
  if (cardGallery) return createGalleryCard(root, context, 'cover')
  return createCard(root, ({ text, rule, icon }) => {
    text(params.tag, 78, 100, 790, 92, { max: 40, accent: true })
    rule(78, 208, 924)
    icon('quote', 78, 276, 82)
    text(params.title, 78, 390, 924, 425, { max: 130, min: 54, display: true })
    rule(78, 925, 84)
    text(params.subtitle, 78, 960, 884, 185, { max: 57, min: 31 })
  })
}
