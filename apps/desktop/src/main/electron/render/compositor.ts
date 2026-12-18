import { createReadStream } from 'node:fs'
import { readFile, realpath } from 'node:fs/promises'
import { createServer } from 'node:http'
import { extname, join, relative, resolve, sep } from 'node:path'
import { BrowserWindow, MessageChannelMain, session } from 'electron'
import type { BehindMask, CardGallery, PlanTheme, SceneCatalog, SceneLayer, Track, Transcript } from '@short-cut/schema'
import { ApiError } from '../../engine/errors.ts'
import type { RenderLayer } from '../../engine/render/frame-protocol.ts'
import type { Layouts, Rect } from '../../engine/render/layout.ts'
import type { RenderFonts } from '../../engine/render/user-fonts.ts'
import { compositorAssetsPath } from '../../engine/paths.ts'
import page from './compositor-page.mjs?asset'
import faceModule from '../../../shared/scene-face.mjs?asset'

const document = '<!doctype html><html lang="ko"><meta charset="utf-8"><title>장면 합성</title><link rel="stylesheet" href="/scenes/_fonts/fonts.css"><style>html,body{margin:0;overflow:hidden;background:transparent}.layer,.item{position:absolute;inset:0}.item{overflow:hidden}#behind,#head{--sc-safe-top:0%;--sc-safe-bottom:0%;--sc-safe-right:0%;--sc-safe-left:0%}#tag{position:absolute;left:0;z-index:2147483647}</style><div class="layer" id="behind"></div><div class="layer" id="head"></div><div class="layer" id="front"></div><canvas hidden id="tag" width="1" height="2"></canvas><script type="module" src="/compositor.mjs"></script></html>'
const policy = "default-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self'; font-src 'self'; connect-src 'none'"
const types: Record<string, string> = {
  '.json': 'application/json', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css',
  '.png': 'image/png', '.jpeg': 'image/jpeg', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml', '.webp': 'image/webp',
  '.woff': 'font/woff', '.woff2': 'font/woff2', '.ttf': 'font/ttf', '.otf': 'font/otf',
}
export type CompositorPlan = {
  kind?: 'reel' | 'card'
  source?: { kind: 'analysis' | 'graphic' | 'whatif' | 'overseas' }
  seed: number
  theme?: PlanTheme
  cardGallery?: CardGallery & { index: number; total: number; coverImage?: string }
  layouts?: Layouts
  headGuards?: Record<string, (Rect | null)[]>
  measureInk?: boolean
  userFonts?: RenderFonts
  stills?: Record<string, string[]>
  output: { width: number; height: number }
  items: { id: string; sceneId: string; start: number; end: number; layer?: SceneLayer; behindMask?: BehindMask; params: Record<string, unknown> }[]
}

export async function openCompositor(
  resources: string, size: { width: number; height: number }, signal: AbortSignal, tagged = false, packaged = false, stillDirectory?: string,
) {
  signal.throwIfAborted()
  const root = await realpath(compositorAssetsPath(resources, packaged))
  const catalog: SceneCatalog = JSON.parse(await readFile(join(root, 'catalog.json'), 'utf8'))
  const allow = new Set([...catalog.scenes.map(({ directory }) => directory), '_fonts', '_kit', '_media', 'three/_kit'])
  const server = createServer((request, response) => {
    const send = (file: string, type: string) => {
      response.writeHead(200, { 'Content-Type': type, 'X-Content-Type-Options': 'nosniff' })
      const stream = createReadStream(file)
      stream.on('error', () => response.destroy())
      response.on('close', () => stream.destroy())
      stream.pipe(response)
    }
    if (request.method !== 'GET') {
      response.writeHead(405).end()
    } else if (request.url === '/') {
      response.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Content-Security-Policy': policy }).end(document)
    } else if (request.url === '/compositor.mjs') {
      send(page, 'text/javascript')
    } else if (request.url === '/scene-face.mjs') {
      send(faceModule, 'text/javascript')
    } else if (stillDirectory && /^\/stills\/still-\d{4,}\.png$/u.test(request.url ?? '')) {
      send(join(stillDirectory, request.url!.slice('/stills/'.length)), 'image/png')
    } else {
      void (async () => {
        const pathname = decodeURIComponent(new URL(request.url ?? '/', 'http://localhost').pathname)
        if (!pathname.startsWith('/scenes/')) return response.writeHead(404).end()
        const path = pathname.slice('/scenes/'.length)
        if (path.includes('\\') || ![...allow].some((prefix) => path.startsWith(prefix + '/'))) {
          return response.writeHead(404).end()
        }
        const file = await realpath(resolve(root, path))
        const local = relative(root, file)
        const type = types[extname(file)]
        if (local.startsWith('..' + sep) || local === '..' || !type ||
            ![...allow].some((prefix) => local.startsWith(prefix.replace('/', sep) + sep))) {
          return response.writeHead(404).end()
        }
        send(file, type)
      })().catch(() => response.writeHead(404).end())
    }
  })
  await new Promise<void>((resolveListen, reject) => {
    server.once('error', reject)
    server.listen(0, '127.0.0.1', resolveListen)
  })
  const address = server.address()
  if (!address || typeof address === 'string') {
    server.close()
    throw new Error('장면 서버를 열 수 없습니다.')
  }
  const origin = `http://127.0.0.1:${address.port}`
  const isolated = session.fromPartition('shortcut-compositor')
  isolated.webRequest.onBeforeRequest(({ url }, reply) => reply({ cancel: !url.startsWith(`${origin}/`) }))
  isolated.setPermissionCheckHandler(() => false)
  isolated.setPermissionRequestHandler((_contents, _permission, reply) => reply(false))
  const { port1, port2 } = new MessageChannelMain()
  let window: BrowserWindow | undefined
  let closed = false
  function close() {
    if (closed) return
    closed = true
    port1.close()
    if (window && !window.isDestroyed()) window.destroy()
    server.close()
    server.closeAllConnections()
    isolated.webRequest.onBeforeRequest(null)
    signal.removeEventListener('abort', close)
  }
  let nextId = 0
  function receive<T>(message?: { type: string; payload: unknown }, timeout = 30_000) {
    const id = message ? ++nextId : 0
    return new Promise<T>((resolveResponse, reject) => {
      const onClose = () => finish(new ApiError(503, 'renderer_unresponsive', '렌더 창 연결이 종료되었습니다.', true))
      const onAbort = () => finish(signal.reason)
      const timer = setTimeout(() => finish(new ApiError(503, 'renderer_unresponsive', '렌더 창이 응답하지 않습니다.', true)), timeout)
      const onMessage = ({ data }: { data: { id: number; ok: boolean; result: T; code?: string; message?: string } }) => {
        if (data.id !== id) return
        const error = data.ok ? undefined : new ApiError(500, data.code ?? 'scene_load_failed', data.message ?? '장면을 불러오지 못했습니다.')
        finish(error, data.result)
      }
      function finish(error?: unknown, result?: T) {
        clearTimeout(timer)
        port1.off('message', onMessage)
        port1.off('close', onClose)
        signal.removeEventListener('abort', onAbort)
        if (error) reject(error)
        else resolveResponse(result as T)
      }
      port1.on('message', onMessage)
      port1.once('close', onClose)
      signal.addEventListener('abort', onAbort, { once: true })
      if (signal.aborted) onAbort()
      else if (message) port1.postMessage({ ...message, id })
    })
  }
  try {
    signal.throwIfAborted()
    signal.addEventListener('abort', close, { once: true })
    window = new BrowserWindow({
      show: false, transparent: true, useContentSize: true, width: size.width, height: size.height + (tagged ? 2 : 0),
      webPreferences: {
        sandbox: true, contextIsolation: true, nodeIntegration: false, offscreen: true, session: isolated,
        backgroundThrottling: false, preload: join(__dirname, '../preload/compositor.js'),
      },
    })
    window.webContents.setWindowOpenHandler(() => ({ action: 'deny' }))
    window.webContents.on('will-navigate', (event) => event.preventDefault())
    window.webContents.on('will-redirect', (event) => event.preventDefault())
    await window.loadURL(`${origin}/`)
    port1.start()
    const ready = receive<void>()
    window.webContents.postMessage('compositor:port', null, [port2])
    await ready
    return {
      window, catalog, close,
      setup: (plan: CompositorPlan, transcript?: Transcript, track?: Track) =>
        receive<{ warnings: string[]; hasBehind: boolean; hasHead: boolean }>({ type: 'setup', payload: { plan, catalog, transcript, track } }),
      seek: (time: number, layer: RenderLayer, frame?: number, timeout?: number) =>
        receive<string[]>({ type: 'seek', payload: { time, layer, frame, height: size.height } }, timeout),
    }
  } catch (error) {
    close()
    throw error
  }
}
