import { renderLane, workerFlags } from './worker-mode.ts'
import type { WorkerMode } from './worker-mode.ts'
import { spawn } from 'node:child_process'
import type { Deck } from '@short-cut/schema'
import { ApiError, invalidInput } from '../errors.ts'
import type { JobContext } from '../handlers.ts'
import { renderProfilePath } from '../paths.ts'
import type { FrameRequest, FrameResponse, FrameSetup, RenderLayer } from './frame-protocol.ts'

type Command = { executable: string; appPath?: string }
type Context = Pick<JobContext<unknown>, 'jobDir' | 'signal' | 'trackChild' | 'warn'>
export type CapturedFrame = { frame: number; layer: RenderLayer; rgba: Buffer; retries: number; rss: number }


type Success = Extract<FrameResponse, { ok: true }>
type Reply = { response: Success; pixels: Buffer }
type Send = (message: FrameRequest, bytes: number, timeout: number) => Promise<Reply>

async function withFrameWorker(command: Command, context: Context, run: (send: Send) => Promise<void>, mode: WorkerMode = 'cpu') {
  const { jobDir, signal } = context
  signal.throwIfAborted()
  const args = [
    ...(command.appPath ? [command.appPath] : []),
    ...workerFlags(mode), '--force-device-scale-factor=1',
    `--user-data-dir=${renderProfilePath(jobDir)}`,
  ]
  const child = spawn(command.executable, args, { cwd: jobDir, stdio: ['ignore', 'pipe', 'pipe', 'ipc'], windowsHide: true })
  const release = context.trackChild(child)
  let stderr = ''
  function unavailable() {
    const error = new ApiError(503, 'renderer_unresponsive', '렌더 프로세스가 응답하지 않습니다.', true)
    if (stderr) error.cause = stderr
    return error
  }
  let stopped = false
  let requestId = 0
  let pending: {
    id: number; pixels: Buffer; size: number; response?: Success
    resolve: (reply: Reply) => void; reject: (error: unknown) => void
    timer: ReturnType<typeof setTimeout>
  } | undefined

  function fail(error: unknown) {
    if (!pending) return
    clearTimeout(pending.timer)
    pending.reject(error)
    pending = undefined
  }
  function settle() {
    if (!pending?.response || pending.size !== pending.pixels.length) return
    clearTimeout(pending.timer)
    pending.resolve({ response: pending.response, pixels: pending.pixels })
    pending = undefined
  }
  const exited = new Promise<void>((resolve) => {
    let finished = false
    const finish = () => {
      if (finished) return
      finished = true
      stopped = true
      release()
      fail(unavailable())
      resolve()
    }
    child.once('exit', finish)
    child.once('error', finish)
  })
  child.stderr!.setEncoding('utf8').on('data', (chunk: string) => { stderr = (stderr + chunk).slice(-4096) })
  child.stdout!.on('data', (data: Buffer) => {
    if (!pending || pending.size + data.length > pending.pixels.length) {
      stopped = true
      fail(unavailable())
      child.kill()
      return
    }
    data.copy(pending.pixels, pending.size)
    pending.size += data.length
    settle()
  })
  child.on('message', (message: FrameResponse) => {
    if (!pending || pending.id !== message.id) return
    if (!message.ok) {
      fail(new ApiError(message.error.code === 'gpu_unavailable' ? 503 : 500, message.error.code, message.error.message, message.error.retryable))
      return
    }
    pending.response = message
    settle()
  })
  const abort = () => {
    fail(signal.reason)
    child.kill()
  }
  signal.addEventListener('abort', abort, { once: true })

  function send(request: FrameRequest, bytes: number, timeout: number) {
    const message = { ...request, id: ++requestId }
    signal.throwIfAborted()
    if (stopped || !child.connected) throw unavailable()
    return new Promise<Reply>((resolve, reject) => {
      const pixels = Buffer.allocUnsafe(bytes)
      const timer = setTimeout(() => fail(unavailable()), timeout)
      pending = { id: message.id, pixels, size: 0, resolve, reject, timer }
      child.send(message, (error) => { if (error && pending?.id === message.id) fail(unavailable()) })
    })
  }

  try {
    await run(send)
  } finally {
    signal.removeEventListener('abort', abort)
    if (child.connected) child.disconnect()
    const force = setTimeout(() => child.kill('SIGKILL'), 2_000)
    try { await exited } finally { clearTimeout(force) }
  }
}

export async function renderFrames(
  command: Command, context: Context, setup: FrameSetup, range: { count: number; fps: number; start?: number; onReady?: (layers: RenderLayer[]) => void },
  consume: (frame: CapturedFrame) => Promise<void> | void,
) {
  const { signal } = context
  signal.throwIfAborted()
  const { width, height } = setup.plan.output
  const length = width * height * 4
  if (!Number.isSafeInteger(length) || length <= 0 || !Number.isSafeInteger(range.count) ||
      range.count < 0 || range.count > 0x800000 || !Number.isFinite(range.fps) || range.fps <= 0) {
    throw invalidInput('렌더 프레임 범위와 크기를 확인해 주세요.')
  }
  await withFrameWorker(command, context, async (send) => {
    const { response } = await send({ type: 'setup', data: setup }, 0, 35_000)
    await context.warn(response.warnings ?? [])
    const layers: RenderLayer[] = ['front']
    if (response.hasBehind || response.hasHead) layers.push('behind')
    if (response.hasHead) layers.push('head')
    range.onReady?.(layers)
    for (let frame = 0; frame < range.count; frame++) {
      const time = (range.start ?? 0) + frame / range.fps
      for (const layer of layers) {
        const reply = await send({ type: 'capture', data: { frame, time, layer } }, length, 10_000)
        if (reply.response.frame !== frame) throw new ApiError(503, 'renderer_unresponsive', '올바른 렌더 프레임을 받지 못했습니다.', true)
        await consume({ frame, layer, rgba: reply.pixels, retries: reply.response.retries ?? 0, rss: reply.response.rss ?? 0 })
      }
    }
  }, renderLane(setup.plan) === 'gpu' ? 'gpu' : 'cpu')
}

export async function renderCardStills(command: Command, ctx: Context, deck: Deck, files: string[], sheet?: string) {
  if (files.length !== deck.slides.length) throw invalidInput('카드 이미지 경로를 확인해 주세요.')
  return renderCardPages(command, ctx, files.map((file, index) => ({ deck, index, file })), sheet)
}

export async function renderCardPages(command: Command, ctx: Context,
  pages: { deck: Deck; index: number; file: string }[], sheet?: string) {
  await withFrameWorker(command, ctx, async (send) => {
    for (const [frame, { deck, index, file }] of pages.entries()) {
      const slide = deck.slides[index]
      if (!slide) throw invalidInput('그릴 카드 번호를 확인해 주세요.')
      const { image: coverImage } = deck.slides[0].params
      const setup: FrameSetup = { plan: {
        kind: 'card', seed: 0, theme: deck.theme, output: { width: 1080, height: 1350 },
        ...(deck.gallery && { cardGallery: { ...deck.gallery, index, total: deck.slides.length,
          coverImage: typeof coverImage === 'string' ? coverImage : undefined } }),
        items: [{ id: slide.id, sceneId: slide.cardId, layer: 'front', start: 0, end: 1, params: slide.params }],
      } }
      const loaded = await send({ type: 'setup', data: setup }, 0, 35_000)
      await ctx.warn(loaded.response.warnings ?? [])
      const captured = await send({ type: 'capture', data: { frame, time: 0, layer: 'front', png: file } }, 0, 10_000)
      if (captured.response.frame !== frame) throw new ApiError(503, 'renderer_unresponsive', '카드 그림을 받지 못했습니다.', true)
      await ctx.warn((captured.response.warnings ?? []).map((warning) => `카드 ${slide.id} ${warning}`))
    }
    if (sheet) await send({ type: 'sheet', data: { files: pages.map(({ file }) => file), output: sheet } }, 0, 30_000)
  })
}
