function setParams(legacyId, input) {
  const params = structuredClone(input)
  // Bundled photos already use the scene's default media.
  if (params.images === 'assets/b롤') delete params.images
  if (legacyId === 'R110') {
    const { text, emph, ...rest } = params
    return { ...rest, ...(text && { sampleText: text }), ...(emph && { emphasis: emph.split('|') }) }
  }
  if (legacyId === 'R72' && params.text) {
    const { text, ...rest } = params
    return { ...rest, items: text.split('|') }
  }
  if (legacyId === 'R66') {
    const { text, pos, ...rest } = params
    return { ...rest, ...(text && { label: text }), ...(pos && { position: pos }) }
  }
  if (legacyId === 'R19' && typeof params.from === 'string') params.from = Number(params.from)
  return params
}

export function applySet(plan, set, scenes) {
  const duration = plan.source.durationSec
  const scale = duration / set.baseDurationSec
  const items = set.items.flatMap((item, index) => {
    const scene = item.sceneId ? scenes.find((s) => s.id === item.sceneId) : scenes.find(({ kind, legacyId, presets }) => kind !== 'card' &&
      (legacyId === item.legacyId || presets?.some(({ legacyId }) => legacyId === item.legacyId)))
    if (!scene) throw new Error(`세트에 쓸 효과를 찾을 수 없어요. ${set.id} ${item.legacyId}`)
    const preset = scene.presets?.find(({ legacyId }) => legacyId === item.legacyId)
    const defaults = Object.fromEntries(Object.entries(scene.options.properties ?? {})
      .filter(([, field]) => Object.hasOwn(field, 'default')).map(([key, field]) => [key, field.default]))
    const params = { ...structuredClone(defaults), ...structuredClone(preset?.options), ...setParams(item.legacyId, item.params) }
    const start = item.start * scale
    const fast = scene.speed === 'fast' || params.speed === 'fast'
    const end = Math.min(duration, item.end * scale, fast ? start + 2 : Infinity)
    if (end - start + 1e-9 < .15) return []
    const layer = preset?.layer ?? scene.layerHint
    const behindMask = preset?.behindMask ?? scene.behindMask
    return [{ id: `${set.id.toLowerCase()}-${index + 1}`, sceneId: scene.id, start, end, params, layer,
      ...(preset && { presetId: preset.id }), ...(fast && { speed: 'fast' }),
      ...(layer === 'behind' && behindMask && { behindMask }) }]
  })
  return { ...plan, items }
}
