import type { SceneCatalog } from '@short-cut/schema'

type Role = 'jalnan' | 'giants' | 'one-mobile-pop'

export function originalFontSlots(scene: string, params: Record<string, unknown>): Partial<Record<string, Role>>
export function requiredOriginalFontGlyphs(catalog: SceneCatalog): Record<Role, string[]>
