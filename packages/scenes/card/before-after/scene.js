import { createGalleryCard } from '../../_kit/card-gallery.mjs'

export function create(root, context) {
  return createGalleryCard(root, context, 'before-after')
}
