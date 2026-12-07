import { createHash } from 'node:crypto'
import { mkdir, open, readFile, rename, rm, writeFile } from 'node:fs/promises'
import { basename, extname, join } from 'node:path'
import type { Plan, SceneCatalog } from '@short-cut/schema'
import { userFontIds } from '../../../shared/workflow.ts'
import type { UserFontChange, UserFontId, UserFontState } from '../../../shared/workflow.ts'
import { readJson, writeJson } from '../files.ts'
import { fontCoverage } from './font-coverage.ts'
import { originalFontSlots, requiredOriginalFontGlyphs } from '../../../../../../packages/scenes/_kit/user-fonts.mjs'

type FontFile = { name: string; extension: '.otf' | '.ttf'; hash: string }
type FontRecords = Partial<Record<UserFontId, FontFile>>
export type RenderFonts = { id: UserFontId; hash: string; base64: string }[]
const maxFontBytes = 32 * 1024 * 1024
const digest = (bytes: Buffer) => createHash('sha256').update(bytes).digest('hex')

export function markDuotoneTitles(plan: Plan): Plan {
  const duotoneTitles = new Set(plan.items.filter(({ sceneId }) => sceneId === 'grade.duotone')
    .map(({ start, end, params }) => JSON.stringify([start, end, params.text])))
  if (!duotoneTitles.size) return plan
  return { ...plan, items: plan.items.map((item) =>
    item.sceneId === 'title.behind' && !item.params.font && duotoneTitles.has(JSON.stringify([item.start, item.end, item.params.text]))
      ? { ...item, params: { ...item.params, font: 'jalnan' } } : item) }
}

export async function createUserFonts(dataDirectory: string, catalog: SceneCatalog | undefined, checkFont: (bytes: Buffer) => Promise<boolean>) {
  const directory = join(dataDirectory, 'user-fonts')
  const index = { file: join(directory, 'fonts.json'), temp: join(directory, 'fonts.json.part') }
  const required: Record<UserFontId, string[]> = catalog
    ? requiredOriginalFontGlyphs(catalog) : { jalnan: [], giants: [], 'one-mobile-pop': [] }
  const saved = await readJson<FontRecords>(index).catch(() => undefined)
  let files: FontRecords = {}
  const path = (id: UserFontId, file: FontFile) => join(directory, `${id}-${file.hash}${file.extension}`)
  function state(): UserFontState {
    return {
      files: Object.fromEntries(userFontIds.flatMap((id) => files[id] ? [[id, files[id].name]] : [])),
      key: userFontIds.flatMap((id) => files[id] ? [`${id}:${files[id].hash}`] : []).join(','),
    }
  }
  for (const id of userFontIds) {
    const file = saved?.[id]
    if (file && typeof file.name === 'string' && /^[a-f0-9]{64}$/u.test(file.hash) &&
        ['.otf', '.ttf'].includes(file.extension)) {
      const bytes = await readFile(path(id, file)).catch(() => undefined)
      if (bytes && digest(bytes) === file.hash) files[id] = file
    }
  }
  let pending: Promise<unknown> = Promise.resolve()
  function serialize<T>(change: () => Promise<T>) {
    const next = pending.then(change)
    pending = next.catch(() => undefined)
    return next
  }
  async function update(id: UserFontId, next?: FontFile, bytes?: Buffer) {
    const previous = files[id]
    const updated = { ...files, [id]: next }
    const different = next && (!previous || path(id, previous) !== path(id, next))
    await mkdir(directory, { recursive: true, mode: 0o700 })
    try {
      if (different && bytes) {
        const file = path(id, next)
        const temp = file + '.part'
        try {
          await writeFile(temp, bytes, { mode: 0o600 })
          await rename(temp, file)
        } finally { await rm(temp, { force: true }) }
      }
      await writeJson(index, updated)
    } catch (error) {
      if (different) await rm(path(id, next), { force: true }).catch(() => undefined)
      throw error
    }
    files = updated
    if (previous && (!next || different)) await rm(path(id, previous), { force: true }).catch(() => undefined)
  }
  return {
    state,
    async install(id: UserFontId, source: string): Promise<UserFontChange> {
      const extension = extname(source).toLowerCase()
      if (extension !== '.otf' && extension !== '.ttf') return { state: state(), error: 'invalid' }
      let bytes: Buffer
      let missing: string[]
      try {
        const file = await open(source, 'r')
        try {
          const info = await file.stat()
          const { size } = info
          if (!info.isFile() || size <= 0 || size > maxFontBytes) return { state: state(), error: 'invalid' }
          bytes = Buffer.allocUnsafe(size)
          const { bytesRead } = await file.read(bytes)
          if (bytesRead !== size) return { state: state(), error: 'invalid' }
        } finally { await file.close() }
        const covers = fontCoverage(bytes)
        if (!await checkFont(bytes)) return { state: state(), error: 'invalid' }
        missing = required[id].filter((glyph) => !covers(glyph))
      } catch {
        return { state: state(), error: 'invalid' }
      }
      if (missing.length) return { state: state(), error: 'missing', missing }
      return serialize(async () => {
        try {
          await update(id, { name: basename(source), extension, hash: digest(bytes) }, bytes)
          return { state: state() }
        } catch { return { state: state(), error: 'storage' } }
      })
    },
    remove(id: UserFontId): Promise<UserFontChange> {
      return serialize(async () => {
        try {
          if (files[id]) await update(id)
          return { state: state() }
        } catch { return { state: state(), error: 'storage' } }
      })
    },
    snapshot(plan: Plan) {
      return serialize(async () => {
        const key = state().key
        const used = new Set(plan.items.flatMap(({ sceneId, params }) => Object.values(originalFontSlots(sceneId, params))))
        const fonts: RenderFonts = []
        for (const id of userFontIds) {
          const file = files[id]
          if (!file || !used.has(id)) continue
          const bytes = await readFile(path(id, file)).catch(() => undefined)
          if (bytes && digest(bytes) === file.hash) fonts.push({ id, hash: file.hash, base64: bytes.toString('base64') })
        }
        return { fonts, key }
      })
    },
  }
}
