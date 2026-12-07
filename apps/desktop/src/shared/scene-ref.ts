import { isSceneNumber, matchesSceneNumber } from '../../../../packages/mcp-adapter/src/scene-lookup.mjs'
import type { SceneCatalog, SceneCatalogEntry } from '@short-cut/schema'

export { isSceneNumber, matchesSceneNumber }

export function resolveRef(catalog: Pick<SceneCatalog, 'scenes'>, ref: string): { sceneId: string; presetId?: string } | undefined {
  const value = ref.trim()
  if (/^[mr]\d{1,3}$/iu.test(value)) {
    for (const scene of catalog.scenes) {
      if (matchesSceneNumber(scene.legacyId, value)) return { sceneId: scene.id }
      const preset = scene.presets?.find(({ legacyId }) => matchesSceneNumber(legacyId, value))
      if (preset) return { sceneId: scene.id, presetId: preset.id }
    }
    return undefined
  }
  const [sceneId, presetId, extra] = value.split('#')
  const scene = catalog.scenes.find(({ id }) => id === sceneId)
  if (!scene || extra !== undefined || (presetId !== undefined && !scene.presets?.some(({ id }) => id === presetId))) return undefined
  return { sceneId, ...(presetId && { presetId }) }
}

export function matchesMotion(entry: SceneCatalogEntry, query: string) {
  const text = query.trim().toLowerCase()
  if (!text) return true
  if (isSceneNumber(text)) return matchesSceneNumber(entry.legacyId, text)
  return [entry.name, entry.description, entry.group].some((value) => value?.toLowerCase().includes(text))
}
