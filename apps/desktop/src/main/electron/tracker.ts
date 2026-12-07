import { BrowserWindow, MessageChannelMain, session } from 'electron'
import { createReadStream } from 'node:fs'
import { createServer } from 'node:http'
import { join } from 'node:path'
import renderer from './tracker-renderer.mjs?asset'
import { ApiError } from '../engine/errors.ts'
import { isReadableFile, trackingPaths } from '../engine/paths.ts'
import { DelegateFailed, trackerDeadline } from '../engine/analysis/track-video.ts'
import type { OpenTrackingWindow, TrackResult, TrackSetup, TrackBatch } from '../engine/analysis/track-video.ts'
import type { EyeFrames, OpenEyeWindow } from '../engine/render/eye-stills.ts'

const document = '<!doctype html><html lang="ko"><meta charset="utf-8"><title>영상 분석</title><script type="module" src="/tracker.mjs"></script></html>'
const csp = "default-src 'none'; script-src 'self' 'wasm-unsafe-eval'; connect-src 'self'; worker-src 'self' blob:"
const wasmStems = ['vision_wasm_internal', 'vision_wasm_module_internal']

export function createTrackingWindow(resources: string): OpenTrackingWindow {
  return createOfflineWindow(resources, 'tracking')
}

export function createEyeWindow(resources: string): OpenEyeWindow {
  const open = createOfflineWindow(resources, 'face-stills')
  return async (signal) => await isReadableFile(trackingPaths(resources).landmarker) ? open(signal) : undefined
}

function createOfflineWindow(resources: string, mode: 'tracking' | 'face-stills') {
  return async (signal: AbortSignal) => {
    signal.throwIfAborted()
    const paths = trackingPaths(resources)
    const assets = new Map<string, [string, string]>([
      ['/tracker.mjs', [renderer, 'text/javascript']],
      ['/vision_bundle.mjs', [paths.bundle, 'text/javascript']],
    ])
    if (mode === 'tracking') {
      assets.set('/models/face.tflite', [paths.face, 'application/octet-stream'])
      assets.set('/models/selfie.tflite', [paths.selfie, 'application/octet-stream'])
    } else {
      assets.set('/models/face_landmarker.task', [paths.landmarker, 'application/octet-stream'])
    }
    for (const stem of wasmStems) {
      assets.set(`/wasm/${stem}.js`, [paths.wasm(`${stem}.js`), 'text/javascript'])
      assets.set(`/wasm/${stem}.wasm`, [paths.wasm(`${stem}.wasm`), 'application/wasm'])
    }
    if (!(await Promise.all([...assets.values()].map(([file]) => isReadableFile(file)))).every(Boolean)) {
      throw new ApiError(503, 'runtime_missing', '오프라인 얼굴·사람 분석 모델을 준비해 주세요.', true)
    }
    const server = createServer((request, response) => {
      if (request.method !== 'GET') {
        response.writeHead(405).end()
      } else if (request.url === '/') {
        response.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Content-Security-Policy': csp }).end(document)
      } else {
        const asset = assets.get(request.url ?? '')
        if (!asset) {
          response.writeHead(404).end()
          return
        }
        const [file, type] = asset
        response.setHeader('Content-Type', type)
        const stream = createReadStream(file)
        stream.on('error', () => response.destroy())
        response.on('close', () => stream.destroy())
        stream.pipe(response)
      }
    })
    await new Promise<void>((resolve, reject) => {
      server.once('error', reject)
      server.listen(0, '127.0.0.1', resolve)
    })
    const address = server.address()
    if (!address || typeof address === 'string') {
      server.close()
      throw new Error('분석 창에 오프라인 리소스를 제공할 수 없습니다.')
    }
    const origin = `http://127.0.0.1:${address.port}`
    const isolated = session.fromPartition(`shortcut-${mode}`)
    const network = { attempted: 0, blocked: 0 }
    isolated.webRequest.onBeforeRequest(({ url }, reply) => {
      const cancel = !url.startsWith(`${origin}/`) && !url.startsWith(`blob:${origin}/`)
      if (cancel) {
        network.attempted++
        network.blocked++
      }
      reply({ cancel })
    })
    isolated.setPermissionCheckHandler(() => false)
    isolated.setPermissionRequestHandler((_contents, _permission, reply) => reply(false))
    const { port1, port2 } = new MessageChannelMain()
    let window: BrowserWindow | undefined
    let closed = false
    const close = () => {
      if (closed) return
      closed = true
      port1.close()
      if (!window?.isDestroyed()) window?.destroy()
      server.close()
      server.closeAllConnections()
      isolated.webRequest.onBeforeRequest(null)
    }
    function receive<T>(message?: unknown) {
      return trackerDeadline(new Promise<T>((resolve, reject) => {
        const onClose = () => {
          port1.off('message', onMessage)
          reject(new ApiError(503, 'tracker_unresponsive', '분석 창 연결이 종료되었습니다.', true))
        }
        const onMessage = ({ data }: { data: { ok: boolean; data: T } }) => {
          port1.off('close', onClose)
          if (data.ok) resolve(data.data)
          else reject(new DelegateFailed('분석 모델을 실행하지 못했습니다.'))
        }
        port1.once('close', onClose)
        port1.once('message', onMessage)
        if (message) port1.postMessage(message)
      }), close, signal)
    }
    try {
      window = new BrowserWindow({
        show: false,
        webPreferences: {
          sandbox: true, contextIsolation: true, nodeIntegration: false, offscreen: false,
          session: isolated, backgroundThrottling: false, preload: join(__dirname, '../preload/tracker.js'),
        },
      })
      window.webContents.setWindowOpenHandler(() => ({ action: 'deny' }))
      window.webContents.on('will-navigate', (event) => event.preventDefault())
      window.webContents.on('will-redirect', (event) => event.preventDefault())
      await trackerDeadline(window.loadURL(`${origin}/`), close, signal)
      port1.start()
      const ready = receive<void>()
      window.webContents.postMessage('tracker:port', null, [port2])
      await ready
      return {
        init: (payload: TrackSetup) => receive<void>({ type: 'init', payload }),
        analyze: (payload: TrackBatch) => receive<TrackResult>({ type: 'frames', payload }),
        scoreEyes: (payload: EyeFrames) => receive<(number | null)[]>({ type: 'eyes', payload }),
        network: () => ({ ...network }),
        close,
      }
    } catch (error) {
      close()
      throw error
    }
  }
}
