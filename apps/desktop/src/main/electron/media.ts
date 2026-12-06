import { open, realpath } from 'node:fs/promises'
import { extname, isAbsolute, join, relative, sep } from 'node:path'
import { Readable } from 'node:stream'
import { isId } from '../engine/types.ts'

const mediaTypes: Record<string, string> = {
  '.mp4': 'video/mp4', '.mov': 'video/quicktime', '.webm': 'video/webm',
  '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp',
}
const contained = (root: string, file: string) => {
  const path = relative(root, file)
  return Boolean(path) && !isAbsolute(path) && path !== '..' && !path.startsWith(`..${sep}`)
}
function byteRange(header: string | null, size: number) {
  if (!header) return { start: 0, end: size - 1 }
  const match = /^bytes=(\d*)-(\d*)$/u.exec(header)
  if (!match || (!match[1] && !match[2]) || size === 0) return
  const start = match[1] ? Number(match[1]) : Math.max(0, size - Number(match[2]))
  const end = match[1] && match[2] ? Math.min(size - 1, Number(match[2])) : size - 1
  if (Number.isSafeInteger(start) && Number.isSafeInteger(end) && start <= end && start < size) return { start, end }
}
async function serve(request: Request, root: string, candidate: string, type: string, projectOnly = false) {
  if (request.method !== 'GET' && request.method !== 'HEAD') return new Response(null, { status: 405 })
  const real = await realpath(candidate)
  if (!contained(root, real)) return new Response(null, { status: 403 })
  if (projectOnly && relative(root, real).split(sep)[0] !== relative(root, candidate).split(sep)[0]) {
    return new Response(null, { status: 403 })
  }
  const file = await open(real, 'r')
  let streaming = false
  try {
    const stat = await file.stat()
    if (!stat.isFile()) return new Response(null, { status: 404 })
    const rangeHeader = request.headers.get('range')
    const range = byteRange(rangeHeader, stat.size)
    if (!range) return new Response(null, { status: 416, headers: { 'Content-Range': `bytes */${stat.size}` } })
    const headers = { 'Accept-Ranges': 'bytes', 'Content-Type': type, 'X-Content-Type-Options': 'nosniff',
      'Cache-Control': 'no-store', ...(request.url.startsWith('sc-assets:') && { 'Access-Control-Allow-Origin': '*' }), 'Content-Length': String(range.end - range.start + 1),
      ...(rangeHeader && { 'Content-Range': `bytes ${range.start}-${range.end}/${stat.size}` }) }
    const status = rangeHeader ? 206 : 200
    if (request.method === 'HEAD' || !stat.size) return new Response(null, { status, headers })
    const stream = Readable.toWeb(file.createReadStream(range)) as ReadableStream<Uint8Array>
    const response = new Response(stream, { status, headers })
    streaming = true
    return response
  } finally {
    if (!streaming) await file.close().catch(() => undefined)
  }
}

export function projectMedia(projectDirectory: string) {
  return async (request: Request) => {
    try {
      const url = new URL(request.url)
      if (url.protocol !== 'sc-media:' || url.hostname !== 'project' || url.username || url.password || url.hash ||
          [...url.searchParams.keys()].join() !== 'path') return new Response(null, { status: 403 })
      const root = await realpath(projectDirectory)
      const original = url.searchParams.get('path') ?? ''
      const type = mediaTypes[extname(original).toLowerCase()]
      const base = contained(projectDirectory, original) ? projectDirectory : root
      if (!type || !isAbsolute(original) || !contained(base, original)) return new Response(null, { status: 403 })
      const parts = relative(base, original).split(sep)
      if (!isId(parts[0]) || parts.length < 3) return new Response(null, { status: 403 })
      return await serve(request, root, join(root, ...parts), type, true)
    } catch { return new Response(null, { status: 404 }) }
  }
}

export function bundledAssets(sceneDirectory: string) {
  return async (request: Request) => {
    try {
      const url = new URL(request.url)
      if (url.hostname !== 'bundle') return new Response(null, { status: 403 })
      const path = decodeURIComponent(url.pathname)
      const font = /^\/_fonts\/pretendard\/Pretendard-(?:Regular|Bold)\.otf$/u.test(path)
      if (!font && !/^\/_previews\/[a-z0-9.-]+\.(?:png|webp)$/u.test(path)) return new Response(null, { status: 403 })
      const root = await realpath(sceneDirectory)
      return await serve(request, root, join(root, path), font ? 'font/otf' : mediaTypes[extname(path)])
    } catch { return new Response(null, { status: 404 }) }
  }
}
