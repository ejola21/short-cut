import { mkdir, readFile, rename, stat, writeFile } from 'node:fs/promises'
import { homedir } from 'node:os'
import { join } from 'node:path'
import type { Rights, RightsCheckResult } from '@short-cut/schema'
import { ApiError, invalidInput } from '../errors.ts'
import { readJson, writeJson } from '../files.ts'
import type { JobHandler } from '../handlers.ts'
import type { enginePaths } from '../paths.ts'
import type { Store } from '../store.ts'

type Paths = ReturnType<typeof enginePaths>
export type RightsInput = { url?: string; own?: boolean; note?: string }
export type RightsDependencies = { getKey?: () => Promise<string | undefined>; fetch?: typeof fetch; outputDir?: () => string | Promise<string> }
export const rightsInputSchema = {
  type: 'object', additionalProperties: false,
  properties: { url: { type: 'string', minLength: 1, maxLength: 2048 }, own: { const: true }, note: { type: 'string', maxLength: 2000, pattern: '\\S' } },
  oneOf: [ { required: ['url'], properties: { url: {}, own: false, note: false } }, { required: ['own', 'note'], properties: { own: {}, note: {}, url: false } } ],
}
const rightsWrites = new Map<string, Promise<unknown>>()
export async function withRightsWrite<T>(file: string, run: () => Promise<T>): Promise<T> {
  const pending = (rightsWrites.get(file) ?? Promise.resolve()).catch(() => {}).then(run)
  rightsWrites.set(file, pending)
  try { return await pending } finally { if (rightsWrites.get(file) === pending) rightsWrites.delete(file) }
}
export function rightsFile(paths: Paths, projectId: string) {
  const file = join(paths.project(projectId).directory, 'rights.json')
  return { file, temp: `${file}.tmp` }
}
export function youtubeId(value: string) {
  try {
    const url = new URL(value)
    if (url.protocol !== 'https:' || url.username || url.password || url.port) return undefined
    const host = url.hostname.toLowerCase()
    const id = host === 'youtu.be' ? /^\/([^/]+)\/?$/.exec(url.pathname)?.[1] :
      ['youtube.com', 'www.youtube.com', 'm.youtube.com'].includes(host) ?
        (url.pathname === '/watch' ? url.searchParams.get('v') : /^\/shorts\/([^/]+)\/?$/.exec(url.pathname)?.[1]) : undefined
    return id && /^[\w-]{11}$/.test(id) ? id : undefined
  } catch { return undefined }
}
export function isoDuration(value: string) {
  const match = /^P(?:(\d+)D)?(?:T(?:(\d+)H)?(?:(\d+)M)?(?:(\d+(?:\.\d+)?)S)?)?$/.exec(value)
  if (!match) return undefined
  const seconds = Number(match[1] ?? 0) * 86400 + Number(match[2] ?? 0) * 3600 + Number(match[3] ?? 0) * 60 + Number(match[4] ?? 0)
  return seconds > 0 && Number.isFinite(seconds) ? seconds : undefined
}
type Metadata = { cc: boolean; author: string; title: string; durationSec?: number; channelUrl?: string }
export function apiMetadata(raw: unknown): Metadata {
  const data = raw as { items?: { status?: { license?: string }; snippet?: { channelTitle?: string; title?: string; channelId?: string }; contentDetails?: { duration?: string } }[] }
  const item = data?.items?.[0]
  if (!item?.status || !item.snippet) throw new Error('metadata')
  return { cc: item.status.license === 'creativeCommon', author: item.snippet.channelTitle ?? '', title: item.snippet.title ?? '',
    durationSec: isoDuration(item.contentDetails?.duration ?? ''),
    ...(item.snippet.channelId && { channelUrl: `https://www.youtube.com/channel/${item.snippet.channelId}` }) }
}
// Extract a balanced JSON object; quoted braces and escaped quotes occur in video titles.
export function watchMetadata(html: string): Metadata {
  const marker = /(?:var\s+ytInitialPlayerResponse\s*=|(?:window\s*\[\s*["']ytInitialPlayerResponse["']\s*\])\s*=|"ytInitialPlayerResponse"\s*:)/g
  let player: { videoDetails?: { title?: string; author?: string; lengthSeconds?: string; channelId?: string } } | undefined
  for (const match of html.matchAll(marker)) {
    const start = html.indexOf('{', match.index! + match[0].length)
    let quoted = false, escaped = false, depth = 0
    for (let i = start; start >= 0 && i < html.length; i++) {
      const c = html[i]
      if (quoted) { if (escaped) escaped = false; else if (c === '\\') escaped = true; else if (c === '"') quoted = false }
      else if (c === '"') quoted = true
      else if (c === '{') depth++
      else if (c === '}' && --depth === 0) {
        try { player = JSON.parse(html.slice(start, i + 1)) } catch { /* Fail closed below. */ }
        break
      }
    }
    if (player?.videoDetails) break
  }
  const details = player?.videoDetails
  if (!details) throw new Error('metadata')
  // Inspect structured license fields, never the description (which can mention CC on a standard video).
  const normalized = html.replace(/\\u0026/g, '&')
  const cc = /"license"\s*:\s*"Creative Commons(?: Attribution license \(reuse allowed\))?"/i.test(normalized) ||
    licenseRows(normalized)
  const duration = Number(details.lengthSeconds)
  return { cc, author: details.author ?? '', title: details.title ?? '',
    durationSec: Number.isFinite(duration) && duration > 0 ? duration : undefined,
    ...(details.channelId && { channelUrl: `https://www.youtube.com/channel/${details.channelId}` }) }
}
function licenseRows(html: string) {
  const marker = /(?:var\s+ytInitialData\s*=|window\s*\[\s*["']ytInitialData["']\s*\]\s*=|"ytInitialData"\s*:)/g
  const text = (raw: unknown): string => {
    if (!raw || typeof raw !== 'object') return ''
    const value = raw as { simpleText?: string; runs?: { text?: string }[] }
    return value.simpleText ?? value.runs?.map((run) => run.text ?? '').join('') ?? ''
  }
  const find = (raw: unknown): boolean => {
    if (!raw || typeof raw !== 'object') return false
    const value = raw as Record<string, unknown>
    const row = value.metadataRowRenderer as { title?: unknown; contents?: unknown[] } | undefined
    if (row && text(row.title) === 'License' && row.contents?.some((entry) => text(entry) === 'Creative Commons Attribution license (reuse allowed)')) return true
    return Object.values(value).some(find)
  }
  for (const match of html.matchAll(marker)) {
    const start = html.indexOf('{', match.index! + match[0].length)
    let quoted = false, escaped = false, depth = 0
    for (let i = start; start >= 0 && i < html.length; i++) {
      const c = html[i]
      if (quoted) { if (escaped) escaped = false; else if (c === '\\') escaped = true; else if (c === '"') quoted = false }
      else if (c === '"') quoted = true
      else if (c === '{') depth++
      else if (c === '}' && --depth === 0) {
        try { if (find(JSON.parse(html.slice(start, i + 1)))) return true } catch { /* Unreadable metadata keeps the lock. */ }
        break
      }
    }
  }
  return false
}
const denied = (reason: string): RightsCheckResult => ({ allowed: false, license: null, reason })
export async function checkRights(input: RightsInput, dependencies: RightsDependencies = {}, signal = AbortSignal.timeout(25_000)): Promise<RightsCheckResult> {
  if (input.own) {
    if (!input.note?.trim()) throw invalidInput('직접 찍었거나 허락받은 근거를 한 줄 적어 주세요.')
    return { allowed: true, license: 'own', reason: '직접 촬영했거나 허락받은 영상으로 기록했어요.',
      rights: { url: '', license: 'own', author: '', title: '', checkedAt: new Date().toISOString(), method: '사용자 확인', note: input.note.trim() } }
  }
  const id = youtubeId(input.url ?? '')
  if (!id) return denied('유튜브 영상 링크만 확인할 수 있어요. 영상 주소를 확인해 주세요.')
  const url = `https://www.youtube.com/watch?v=${id}`
  try {
    const key = await dependencies.getKey?.()
    const endpoint = key ? `https://www.googleapis.com/youtube/v3/videos?part=status,snippet,contentDetails&id=${id}&key=${encodeURIComponent(key)}` : `${url}&hl=en`
    const response = await (dependencies.fetch ?? fetch)(endpoint, { signal: AbortSignal.any([signal, AbortSignal.timeout(25_000)]), redirect: 'error' })
    if (!response.ok) return denied('권리 정보를 확인하지 못했어요. 잠시 뒤 다시 확인해 주세요.')
    const text = await limitedText(response)
    const meta = key ? apiMetadata(JSON.parse(text)) : watchMetadata(text)
    if (!meta.cc) return { ...denied('재사용 허용(CC BY) 표시가 없는 영상이에요. 직접 찍었거나 허락받았다면 근거를 적어 주세요.'), source: { url, author: meta.author, title: meta.title, durationSec: meta.durationSec, channelUrl: meta.channelUrl } }
    return { allowed: true, license: 'CC BY', reason: '재사용 허용(CC BY) 영상이에요. 원작자 표시가 필요해요.', rights: {
      url, license: 'CC BY', author: meta.author, title: meta.title, checkedAt: new Date().toISOString(),
      method: key ? 'YouTube Data API' : '유튜브 공개 페이지', ...(meta.durationSec && { durationSec: meta.durationSec }), ...(meta.channelUrl && { channelUrl: meta.channelUrl }),
    } }
  } catch {
    signal.throwIfAborted()
    // Never propagate fetch errors: their messages can contain the API key URL.
    return denied('권리 정보를 확인하지 못했어요. 잠시 뒤 다시 확인해 주세요.')
  }
}
async function limitedText(response: Response) {
  const reader = response.body?.getReader()
  if (!reader) throw new Error('empty')
  let size = 0
  const parts: Uint8Array[] = []
  try {
    while (true) {
      const { done, value } = await reader.read()
      if (done) break
      size += value.byteLength
      if (size > 8 * 1024 * 1024) throw new Error('size')
      parts.push(value)
    }
    return Buffer.concat(parts).toString('utf8')
  } finally { await reader.cancel().catch(() => {}) }
}
export async function requireRights(paths: Paths, projectId: string) {
  const result = await readJson<RightsCheckResult>(rightsFile(paths, projectId))
  const rights = result?.rights
  if (!result?.allowed || !rights || !(rights.license === 'CC BY' || rights.license === 'own' && rights.note?.trim())) {
    throw new ApiError(409, 'rights_required', '먼저 원본의 재사용 허용을 확인해 주세요. 직접 찍었거나 허락받았다면 근거를 한 줄 적어 주세요.')
  }
  return rights
}
export function lengthWarning(fileSeconds: number, rights?: Rights) {
  return rights?.durationSec && Math.abs(fileSeconds - rights.durationSec) > 3
    ? '넣은 파일과 링크 영상의 길이가 3초 넘게 달라요. 같은 영상인지 확인해 주세요.' : undefined
}
// CSV cells are quoted and spreadsheet formula prefixes are neutralized.
const cell = (value: string) => '"' + (/^[\s]*[=+@-]/u.test(value) ? "'" + value : value).replaceAll('"', '""') + '"'
function rows(text: string) {
  const result: string[][] = []; let row: string[] = [], value = '', quoted = false
  for (let i = 0; i < text.length; i++) {
    const c = text[i]
    if (c === '"') { if (quoted && text[i + 1] === '"') { value += '"'; i++ } else quoted = !quoted }
    else if (!quoted && (c === ',' || c === '\n')) { row.push(value.replace(/\r$/, '')); value = ''; if (c === '\n') { result.push(row); row = [] } }
    else value += c
  }
  if (value || row.length) { row.push(value); result.push(row) }
  return result
}
const csvWrites = new Map<string, Promise<void>>()
export async function appendRightsRecord(outputDir: string, projectId: string, rights: Rights) {
  const file = join(outputDir, '권리기록.csv')
  const pending = (csvWrites.get(file) ?? Promise.resolve()).catch(() => {}).then(async () => {
    await mkdir(outputDir, { recursive: true })
    const old = await readFile(file, 'utf8').catch((error: NodeJS.ErrnoException) => { if (error.code !== 'ENOENT') throw error; return '' })
    const values = [rights.checkedAt, rights.url, rights.author, rights.title, rights.license, rights.method, projectId, rights.note ?? '']
    if (rows(old.replace(/^\uFEFF/, '')).some((row) => row[1] === rights.url && row[6] === projectId)) return
    const header = ['날짜', '링크', '원작자', '제목', '라이선스', '확인 방법', '프로젝트', '메모'].map(cell).join(',') + '\r\n'
    const content = (old ? old.replace(/^\uFEFF/, '').replace(/(?:\r?\n)?$/, '\r\n') : header) + values.map(cell).join(',') + '\r\n'
    await writeCsv(file, '\uFEFF' + content)
  })
  csvWrites.set(file, pending)
  try { await pending } finally { if (csvWrites.get(file) === pending) csvWrites.delete(file) }
}
async function writeCsv(file: string, content: string) {
  await writeFile(`${file}.tmp`, content, { mode: 0o600 })
  await rename(`${file}.tmp`, file)
}
export function rightsCheckHandler(store: Store, dependencies: RightsDependencies = {}): JobHandler<RightsInput> {
  return { type: 'rights-check', lane: 'ai', inputSchema: rightsInputSchema,
    async run(ctx) {
      const result = await checkRights(ctx.input, dependencies, ctx.signal)
      ctx.signal.throwIfAborted()
      const file = rightsFile(store.paths, ctx.job.projectId)
      const previous = await readJson<RightsCheckResult & { pendingJobId?: string }>(file)
      if (previous?.pendingJobId && previous.pendingJobId !== ctx.job.id) return { artifacts: [], rightsCheck: result }
      if (result.rights) {
        // Own confirmation keeps the link metadata from the previous lookup.
        if (ctx.input.own) {
          const source = previous?.source ?? previous?.rights
          if (source) result.rights = { ...result.rights, url: source.url, author: source.author, title: source.title, ...(source.durationSec && { durationSec: source.durationSec }), ...(source.channelUrl && { channelUrl: source.channelUrl }) }
        }
        const settings = await readJson<{ outputDir?: string }>(store.paths.uiSettings)
        const output = await dependencies.outputDir?.() ?? settings?.outputDir ?? join(homedir(), 'Movies', 'short-cut')
        await appendRightsRecord(output, ctx.job.projectId, result.rights)
      }
      await withRightsWrite(file.file, async () => {
        const latest = await readJson<{ pendingJobId?: string }>(file)
        if (!latest?.pendingJobId || latest.pendingJobId === ctx.job.id) await writeJson(file, result, ctx.signal)
      })
      return { artifacts: [{ kind: 'json', path: file.file, label: '권리 확인', bytes: (await stat(file.file)).size }], rightsCheck: result, completionMessage: result.reason }
    },
  }
}
