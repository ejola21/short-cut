import { createCard } from '../../_kit/card.mjs'
import { createGalleryCard } from '../../_kit/card-gallery.mjs'

export function create(root, context) {
  const { params, cardGallery } = context
  if (cardGallery) return createGalleryCard(root, context, 'cta')
  return createCard(root, ({ text, panel, icon, header }) => {
    header('내 문장으로 연습하기')
    text(params.headline, 78, 248, 924, 358, { max: 95, min: 44, display: true })
    panel(78, 676, 924, 210)
    icon('arrow', 112, 751, 62)
    text(params.keyword, 208, 706, 749, 151, { max: 84, min: 30, accent: true })
    text(params.guide, 78, 938, 924, 236, { max: 57, min: 28 })
  })
}
