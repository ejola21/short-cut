const beats = new Set(['hook', 'expression', 'example', 'compare', 'number', 'list', 'emphasis', 'cta'])
const tiers = new Set(['auto', 'conditional', 'excluded'])

export function checkComposeCandidates(candidates, scenes) {
  const refs = new Map()
  for (const scene of scenes.filter(({ kind }) => kind !== 'card')) {
    refs.set(scene.id, scene)
    if (scene.legacyId) refs.set(scene.legacyId, scene)
    for (const { id, legacyId } of scene.presets ?? []) {
      refs.set(`${scene.id}#${id}`, scene)
      if (legacyId) refs.set(legacyId, scene)
    }
  }
  if (!Array.isArray(candidates)) throw new Error('자동 구성 후보 목록을 확인해 주세요.')
  const seen = new Set()
  for (const { ref, tier, beats: tags, reason, line, maxLen, numberSlots, limit, rulesFill } of candidates) {
    const scene = refs.get(ref)
    const properties = scene?.options.properties ?? {}
    function textField(path) {
      let field = scene?.options
      for (const part of path.split('.')) {
        field = field?.properties?.[part.replace(/\[\]$/u, '')]
        if (part.endsWith('[]')) field = field?.items
      }
      return field
    }
    if (!scene || seen.has(ref) || !tiers.has(tier) || !Array.isArray(tags) || tags.some((tag) => !beats.has(tag)) ||
        (tier === 'excluded' ? !reason?.trim() : !tags.length || typeof line !== 'string' || line.length > 40 ||
          !Number.isInteger(limit) || limit < 1 || !maxLen) ||
        Object.entries(maxLen ?? {}).some(([key, value]) => {
          const field = textField(key)
          return field?.type !== 'string' || !Number.isInteger(value) || value < 1 || value > (field.maxLength ?? Infinity)
        }) || (rulesFill && !Object.hasOwn(maxLen ?? {}, rulesFill)) ||
        numberSlots?.some((key) => !Object.hasOwn(properties, key))) {
      throw new Error(`자동 구성 후보의 번호, 박자 또는 옵션을 확인해 주세요. ${ref}`)
    }
    seen.add(ref)
  }
  return candidates
}
