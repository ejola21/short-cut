import { plainEmphasis } from './emphasis.mjs'
import { stripSupportedEmoji } from './emoji/index.mjs'

export function originalFontSlots(scene, params) {
  switch (scene) {
    case 'title.behind':
      if (params.font === 'jalnan') return { text: 'jalnan' }
      return params.enter === 'drop' && params.font !== 'serif' ? { text: 'giants' } : {}
    case 'fx.stamp':
    case 'grade.duotone':
    case 'title.bubble': return { text: 'jalnan' }
    case 'title.flip-countdown': return { digits: 'jalnan' }
    case 'title.magazine': return (params.look ?? 'star') === 'star' && params.part !== 'front' ? { text: 'jalnan' } : {}
    case 'title.sign': return params.look === 'neon' ? { text: 'jalnan' } : {}
    case 'fx.freeze': return params.style === 'title' && params.part === 'title' ? { text: 'giants' } : {}
    case 'title.word-pop':
    case 'prop.card-swipe': return { text: 'giants' }
    case 'title.word-swap': return { words: 'giants' }
    case 'title.pill':
      if (params.look === 'pill-title') return { text: 'giants', sub: 'giants' }
      return params.look === 'sticker' ? { text: 'giants' } : {}
    case 'title.hook': return params.size === 'max' ? { text: 'giants', lines: 'giants' } : {}
    case 'title.situation': return { text: 'giants', sub: 'giants' }
    default: return {}
  }
}

export function originalFont(ctx, scene, slot, fallback) {
  const role = originalFontSlots(scene, ctx.params)[slot]
  const family = ctx.userFontFamilies?.[role]
  return family ? `"${family}", ${fallback ?? `"${ctx.theme?.fontDisplay ?? 'Pretendard'}", Pretendard`}` : fallback
}

export function requiredOriginalFontGlyphs(catalog) {
  const required = { jalnan: new Set(), giants: new Set(), 'one-mobile-pop': new Set() }
  const scenes = new Map(catalog.scenes.map((scene) => [scene.id, scene]))
  const legacy = new Map()
  function add(id, params) {
    for (const [slot, role] of Object.entries(originalFontSlots(id, params))) {
      const values = slot === 'digits' ? '0123456789' : params[slot]
      const text = Array.isArray(values) ? values.join(' ') : String(values ?? '')
      const shown = id === 'title.magazine' || id === 'fx.stamp' ? text.toUpperCase() : text
      for (const char of stripSupportedEmoji(plainEmphasis(shown)).replace(/[\s|]/gu, '')) required[role].add(char)
    }
  }
  function addScene(scene, params) {
    const defaults = Object.fromEntries(Object.entries(scene.options.properties ?? {}).map(([key, value]) => [key, value.default]))
    const values = { ...defaults, ...params }
    add(scene.id, values)
    for (const link of scene.companions ?? []) {
      add(link.sceneId, { ...Object.fromEntries((link.inherit ?? []).map((key) => [key, values[key]])), ...link.params })
    }
  }
  for (const scene of scenes.values()) {
    addScene(scene, {})
    if (scene.legacyId) legacy.set(scene.legacyId, { scene, options: {} })
    for (const preset of scene.presets ?? []) {
      const options = preset.options ?? preset.params
      addScene(scene, options)
      if (preset.legacyId) legacy.set(preset.legacyId, { scene, options })
    }
    for (const item of scene.sample?.items ?? []) {
      const entry = scenes.get(item.sceneId)
      if (entry) addScene(entry, item.params)
    }
  }
  for (const set of catalog.sets ?? []) for (const { legacyId, params } of set.items) {
    const entry = legacy.get(legacyId)
    if (entry) addScene(entry.scene, { ...entry.options, ...params })
  }
  return Object.fromEntries(Object.entries(required).map(([role, glyphs]) => [role, [...glyphs].sort()]))
}
