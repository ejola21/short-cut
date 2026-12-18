import { probeWebGLFrame, requireWebGL } from '../../engine/render/webgl-probe.ts'
import type { WorkerMode } from '../../engine/render/worker-mode.ts'
import { join } from 'node:path'
import { writeFile } from 'node:fs/promises'
import { app } from 'electron'
import type { NativeImage } from 'electron'
import { ApiError } from '../../engine/errors.ts'
import { devResourcesPath } from '../../engine/paths.ts'
import type { FrameCommand, FrameResponse } from '../../engine/render/frame-protocol.ts'
import { writeCardSheet } from './card-sheet.ts'
import { openCompositor } from './compositor.ts'

const timeoutMs = 2_000
const maxRetries = 3

function matches(image: NativeImage, width: number, height: number, marker: number) {
  const size = image.getSize()
  if (size.width !== width || size.height !== height + 2) return false
  const bytes = image.crop({ x: 0, y: height, width: 1, height: 2 }).toBitmap()
  return bytes.length === 8 && bytes.readUInt32LE(0) === ((marker | 0xff000000) >>> 0) &&
    bytes.readUInt32LE(4) === (((marker ^ 0xffffff) | 0xff000000) >>> 0)
}

function rgba(image: NativeImage, width: number, height: number) {
  const bytes = image.crop({ x: 0, y: 0, width, height }).toBitmap()
  const pixels = new Uint32Array(bytes.buffer, bytes.byteOffset, width * height)
  for (let i = 0; i < pixels.length; i++) {
    const bgra = pixels[i]
    const alpha = bgra >>> 24
    if (alpha === 0) pixels[i] = 0
    else if (alpha === 255) pixels[i] = (bgra & 0xff00ff00) | ((bgra >>> 16) & 255) | ((bgra & 255) << 16)
    else {
      const factor = 255 / alpha
      const red = Math.min(255, Math.round(((bgra >>> 16) & 255) * factor))
      const green = Math.min(255, Math.round(((bgra >>> 8) & 255) * factor))
      const blue = Math.min(255, Math.round((bgra & 255) * factor))
      pixels[i] = (alpha << 24) | (blue << 16) | (green << 8) | red
    }
  }
  return bytes
}

export function startRenderWorker(mode: WorkerMode = 'cpu') {
  if (!process.send) {
    app.exit(1)
    return
  }
  const controller = new AbortController()
  let compositor: Awaited<ReturnType<typeof openCompositor>> | undefined
  let gpuChecked = false
  let size: { width: number; height: number } | undefined
  app.on('window-all-closed', () => {})
  process.once('disconnect', () => {
    controller.abort()
    compositor?.close()
    app.exit(0)
  })
  const send = (response: FrameResponse) => { if (process.connected) process.send?.(response) }
  process.on('message', async (command: FrameCommand) => {
    try {
      if (command.type === 'sheet') {
        await writeCardSheet(command.data.files, command.data.output, controller.signal)
        send({ id: command.id, ok: true })
        return
      }
      if (command.type === 'setup') {
        await app.whenReady()
        const resources = app.isPackaged ? process.resourcesPath : devResourcesPath(app.getAppPath())
        size = command.data.plan.output
        compositor ??= await openCompositor(resources, size, controller.signal, true, app.isPackaged, join(process.cwd(), 'stills'))
        if (mode === 'gpu' && !gpuChecked) {
          const available = await compositor.window.webContents.executeJavaScript(`(${probeWebGLFrame.toString()})()`)
            .catch(() => false)
          requireWebGL(available)
          gpuChecked = true
        }
        compositor.window.webContents.setFrameRate(60)
        const setup = await compositor.setup(command.data.plan, command.data.transcript, command.data.track)
        send({ id: command.id, ok: true, ...setup })
        return
      }
      if (!compositor || !size) throw new ApiError(500, 'scene_load_failed', '렌더 장면을 먼저 준비해 주세요.')
      const { frame, time, layer, png } = command.data
      const marker = (frame * 2 + Number(layer === 'behind')) ^ (layer === 'head' ? 0x800000 : 0) ^ 0x6d38c1
      const { width, height } = size
      const contents = compositor.window.webContents
      let stillSeek: Promise<string[]> | undefined
      for (let retries = 0; retries <= maxRetries; retries++) {
        let listener: ((event: unknown, dirty: unknown, image: NativeImage) => void) | undefined
        let timer: ReturnType<typeof setTimeout> | undefined
        try {
          const paint = new Promise<NativeImage>((resolve, reject) => {
            timer = setTimeout(() => reject(new ApiError(503, 'renderer_unresponsive', '렌더 프레임이 도착하지 않았습니다.', true)), timeoutMs)
            listener = (_event, _dirty, image) => {
              if (matches(image, width, height, marker)) resolve(image)
            }
            contents.on('paint', listener)
          })
          const seek = png ? (stillSeek ??= compositor.seek(0, layer, frame, timeoutMs))
            : compositor.seek(time, layer, frame, timeoutMs)
          const [image, warnings] = await Promise.all([paint, seek.then((value) => { contents.invalidate(); return value })])
          if (png) await writeFile(png, image.crop({ x: 0, y: 0, width, height }).toPNG())
          else {
            const pixels = rgba(image, width, height)
            await new Promise<void>((resolve, reject) => process.stdout.write(pixels, (error) => error ? reject(error) : resolve()))
          }
          send({ id: command.id, ok: true, frame, retries, rss: process.memoryUsage.rss(), warnings })
          return
        } catch (error) {
          if (!(error instanceof ApiError) || error.code !== 'renderer_unresponsive' || retries === maxRetries) throw error
        } finally {
          if (listener) contents.off('paint', listener)
          clearTimeout(timer)
        }
      }
    } catch (error) {
      const detail = error instanceof ApiError ? error.body.error :
        { code: 'renderer_unresponsive', message: '렌더 프로세스에서 프레임을 받지 못했습니다.', retryable: true }
      send({ id: command.id, ok: false, error: detail })
    }
  })
}
