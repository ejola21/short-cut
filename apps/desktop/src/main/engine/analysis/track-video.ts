import { once } from 'node:events'
import { writeFile } from 'node:fs/promises'
import { PassThrough } from 'node:stream'
import type { FaceBox, Track } from '@short-cut/schema'
import { ApiError } from '../errors.ts'
import type { NativeTools, ToolContext } from '../native-tools.ts'
import { probeVideo } from './cut-video.ts'

export type Delegate = 'GPU' | 'CPU'
export type TrackSetup = { width: number; height: number; fps: number; delegate: Delegate }
export type TrackBatch = { start: number; frames: ArrayBuffer[] }
export type TrackResult = { faces: (FaceBox | null)[]; masks: ArrayBuffer[]; inferenceMs: number; processingMs: number }
export type TrackingWindow = {
  init(setup: TrackSetup): Promise<void>
  analyze(batch: TrackBatch): Promise<TrackResult>
  network(): { attempted: number; blocked: number }
  close(): void
}
export type OpenTrackingWindow = (signal: AbortSignal) => Promise<TrackingWindow>
export class DelegateFailed extends Error {}

const width = 540
export const batchSize = 8

export async function trackerDeadline<T>(operation: Promise<T>, close: () => void, signal: AbortSignal, ms = 30_000) {
  let timer: ReturnType<typeof setTimeout> | undefined
  let abort: (() => void) | undefined
  try {
    signal.throwIfAborted()
    return await Promise.race([operation, new Promise<never>((_, reject) => {
      timer = setTimeout(() => reject(new ApiError(503, 'tracker_unresponsive', '분석 창이 응답하지 않습니다.', true)), ms)
      abort = () => reject(signal.reason)
      signal.addEventListener('abort', abort, { once: true })
    })])
  } catch (error) {
    close()
    throw error
  } finally {
    clearTimeout(timer)
    if (abort) signal.removeEventListener('abort', abort)
  }
}

async function* batches(stream: PassThrough, frameBytes: number, stats: { copyMs: number }) {
  let frames: ArrayBuffer[] = []
  let bytes = new Uint8Array(frameBytes)
  let filled = 0
  for await (const block of stream as AsyncIterable<Buffer>) {
    let offset = 0
    let started = performance.now()
    while (offset < block.length) {
      const size = Math.min(frameBytes - filled, block.length - offset)
      bytes.set(block.subarray(offset, offset + size), filled)
      offset += size
      filled += size
      if (filled !== frameBytes) continue
      frames.push(bytes.buffer)
      bytes = new Uint8Array(frameBytes)
      filled = 0
      if (frames.length === batchSize) {
        stats.copyMs += performance.now() - started
        yield frames
        started = performance.now()
        frames = []
      }
    }
    stats.copyMs += performance.now() - started
  }
  if (filled) throw new Error('분석 영상의 마지막 프레임이 잘렸습니다.')
  if (frames.length) yield frames
}

export async function trackVideo(
  tools: NativeTools, openWindow: OpenTrackingWindow, source: string, trackFile: string, maskFile: string,
  ctx: ToolContext, onProgress: (fraction: number) => void, delegates: Delegate[] = ['GPU', 'CPU'],
) {
  const started = performance.now()
  const { width: inputWidth, height: inputHeight, fps, fpsExpression, duration } = await probeVideo(tools, source, ctx)
  const height = Math.round(inputHeight * width / inputWidth)
  const track: Track = { schemaVersion: 1, fps, analysisWidth: width, frames: [] }
  const expected = Math.max(1, Math.round(duration * fps))
  const stride = Math.ceil(fps / 30)
  const stats = { copyMs: 0, inferenceMs: 0, messageMs: 0, processingMs: 0, attempted: 0, blocked: 0 }

  async function run(delegate: Delegate) {
    const window = await openWindow(ctx.signal)
    const controller = new AbortController()
    const signal = AbortSignal.any([ctx.signal, controller.signal])
    try {
      await window.init({ width, height, fps: fps / stride, delegate })
      const decoded = new PassThrough()
      const masks = new PassThrough()
      let pipelineError: unknown
      let decodedFrames = 0
      let inferredFrames = 0
      // RGB 변환 전에 간격을 적용한다. 마지막 묶음의 원본 길이는 필터 앞에서 센다.
      const scale = `scale=${width}:${height}`
      const filter = stride > 1 ? `showinfo=checksum=0,select=not(mod(n\\,${stride})),${scale}` : scale
      function stop(error: unknown) {
        pipelineError ??= error
        controller.abort(error)
        decoded.destroy()
        masks.destroy()
      }
      const decode = tools.ffmpeg([
        '-nostdin', '-nostats', '-v', stride > 1 ? 'info' : 'error', '-i', source, '-map', '0:v:0', '-vf', filter,
        '-fps_mode', 'passthrough', '-pix_fmt', 'rgb24', '-f', 'rawvideo', '-',
      ], {
        ...ctx, signal, stdoutTo: decoded,
        onStderrLine(line) {
          const frame = /\[Parsed_showinfo_\d+ @ [^\]]+\]\s+n:\s*(\d+)/.exec(line)
          if (frame) decodedFrames = Number(frame[1]) + 1
        },
      }).catch(stop)
      const encode = tools.ffmpeg([
        '-nostdin', '-v', 'error', '-y', '-f', 'rawvideo', '-pixel_format', 'gray',
        '-video_size', `${width}x${height}`, '-framerate', fpsExpression, '-i', '-',
        '-c:v', 'ffv1', '-pix_fmt', 'gray', maskFile,
      ], { ...ctx, signal, stdinFrom: masks }).catch(stop)
      let previous: { face: FaceBox | null; mask: Buffer } | undefined
      async function writePrevious(count: number) {
        if (!previous) return
        for (let i = 0; i < count; i++) {
          track.frames.push({ t: track.frames.length / fps, face: previous.face })
          if (!masks.write(previous.mask)) await once(masks, 'drain', { signal })
        }
      }

      try {
        for await (const frames of batches(decoded, width * height * 3, stats)) {
          signal.throwIfAborted()
          const sent = performance.now()
          const result = await window.analyze({ start: inferredFrames, frames })
          stats.messageMs += Math.max(0, performance.now() - sent - result.processingMs)
          stats.processingMs += result.processingMs
          stats.inferenceMs += result.inferenceMs
          if (result.faces.length !== frames.length || result.masks.length !== frames.length) {
            throw new Error('분석 창이 프레임 수와 다른 결과를 보냈습니다.')
          }
          for (const [index, mask] of result.masks.entries()) {
            if (mask.byteLength !== width * height) throw new Error('분석 창의 마스크 해상도가 올바르지 않습니다.')
            await writePrevious(stride)
            previous = { face: result.faces[index], mask: Buffer.from(mask) }
            inferredFrames++
          }
          onProgress(Math.min(1, track.frames.length / expected))
        }
        await decode
        if (pipelineError) throw pipelineError
        const remaining = stride === 1 ? 1 : decodedFrames - track.frames.length
        if (previous && (remaining < 1 || remaining > stride)) {
          throw new Error('분석 영상의 원본 프레임 수가 일치하지 않습니다.')
        }
        await writePrevious(remaining)
        masks.end()
        await encode
        if (pipelineError) throw pipelineError
      } catch (error) {
        stop(error)
        await Promise.all([decode, encode])
        throw pipelineError
      }
      if (!track.frames.length) throw new Error('분석 영상에 프레임이 없습니다.')
      await writeFile(trackFile, JSON.stringify(track))
      return inferredFrames
    } finally {
      const network = window.network()
      stats.attempted += network.attempted
      stats.blocked += network.blocked
      window.close()
    }
  }

  for (const [index, delegate] of delegates.entries()) {
    try {
      const inferredFrames = await run(delegate)
      return { ...stats, frames: track.frames.length, inferredFrames, delegate, wallMs: performance.now() - started }
    } catch (error) {
      if (!(error instanceof DelegateFailed) || index === delegates.length - 1 || ctx.signal.aborted) throw error
      track.frames.length = 0
      ctx.log.info('tracker_cpu_fallback')
    }
  }
  throw new Error('사용할 수 있는 추적 위임이 없습니다.')
}
