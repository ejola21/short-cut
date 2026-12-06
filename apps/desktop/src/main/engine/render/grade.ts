import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import type { Plan, SceneCatalog } from '@short-cut/schema'
import { ApiError } from '../errors.ts'

export async function buildGradeFilters(plan: Plan, catalog: SceneCatalog, directory: string, signal: AbortSignal) {
  const grades = new Map(catalog.scenes.filter(({ kind }) => kind === 'grade').map((entry) => [entry.id, entry]))
  const result: string[] = []
  for (const item of plan.items) {
    const manifest = grades.get(item.sceneId)
    if (!manifest) continue
    signal.throwIfAborted()
    try {
      const module = await import(pathToFileURL(join(directory, manifest.directory, manifest.module)).href)
      const filters: { name: string; args: Record<string, number> }[] = module.filters(item.params)
      for (const { name, args } of filters) {
        if (!/^[a-z0-9_]+$/.test(name) || !manifest.filterNames?.includes(name)) throw new Error('필터 이름이 등록되지 않았습니다.')
        const pairs = Object.entries(args).map(([key, value]) => {
          if (!/^[a-z][a-z0-9_]*$/.test(key) || key === 'enable' || !Number.isFinite(value)) throw new Error('필터 값이 올바르지 않습니다.')
          return `${key}=${value}`
        })
        pairs.push(`enable='gte(t,${item.start.toFixed(9)})*lt(t,${item.end.toFixed(9)})'`)
        result.push(`${name}=${pairs.join(':')}`)
      }
    } catch {
      throw new ApiError(500, 'scene_error', `색 보정 장면 ${item.sceneId}을(를) 적용하지 못했습니다.`)
    }
  }
  return result
}
