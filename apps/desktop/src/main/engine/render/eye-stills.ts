import { readFile, rm } from 'node:fs/promises'
import { join } from 'node:path'
import type { Track } from '@short-cut/schema'
import { smoothedFace } from '../../../shared/scene-face.mjs'
import type { NativeTools, ToolContext } from '../native-tools.ts'

export type EyeFrames = { size: number; frames: ArrayBuffer[] }
export type EyeWindow = { scoreEyes(batch: EyeFrames): Promise<(number | null)[]>; close(): void }
export type OpenEyeWindow = (signal: AbortSignal) => Promise<EyeWindow | undefined>

const size = 384
const frameBytes = size * size * 3

export function createEyePicker(open: OpenEyeWindow, tools: NativeTools, source: string, track: Track,
  fps: number, duration: number, ctx: ToolContext) {
  const results = new Map<number, number>()
  const path = join(ctx.cwd, 'eye-frames.rgb')
  let window: EyeWindow | undefined
  let unavailable = false
  return {
    close: () => window?.close(),
    async pick(requested: number) {
      const cached = results.get(requested)
      if (cached !== undefined) return cached
      if (unavailable) return requested
      const frame = Math.round(requested * fps)
      const interval = Math.max(1, Math.round(fps * .15))
      const last = Math.ceil(duration * fps - 1e-7) - 1
      const candidates = [-2, -1, 0, 1, 2].map((offset) => frame + offset * interval)
        .filter((value) => value >= 0 && value <= last && smoothedFace(track, value / fps))
      if (candidates.length < 2) return requested
      let chosen = requested
      const started = performance.now()
      try {
        window ??= await open(ctx.signal)
        if (!window) {
          unavailable = true
          return requested
        }
        const first = candidates[0]
        const select = candidates.map((candidate) => `eq(n,${candidate - first})`).join('+')
        const filter = `fps=${fps}:start_time=0,select='${select}',scale=${size}:${size}:force_original_aspect_ratio=decrease,` +
          `pad=${size}:${size}:(ow-iw)/2:(oh-ih)/2`
        await tools.ffmpeg(['-nostdin', '-y', '-v', 'error', '-ss', (first / fps).toFixed(9), '-i', source,
          '-an', '-vf', filter, '-frames:v', String(candidates.length), '-fps_mode', 'passthrough',
          '-pix_fmt', 'rgb24', '-threads', '1', '-f', 'rawvideo', path], ctx)
        const raw = await readFile(path)
        const frames = Array.from({ length: Math.floor(raw.length / frameBytes) }, (_, i) =>
          Uint8Array.from(raw.subarray(i * frameBytes, (i + 1) * frameBytes)).buffer)
        const scores = await window.scoreEyes({ size, frames })
        let best = -1
        let nearest = Infinity
        for (const [index, score] of scores.entries()) {
          if (score === null || !Number.isFinite(score)) continue
          const distance = Math.abs(candidates[index] - frame)
          if (score > best || (score === best && distance < nearest)) {
            best = score
            nearest = distance
            chosen = candidates[index] / fps
          }
        }
      } catch {
        ctx.signal.throwIfAborted()
        window?.close()
        window = undefined
        unavailable = true
      } finally {
        await rm(path, { force: true })
      }
      ctx.log.info(`face_still_search_ms_${Math.round(performance.now() - started)}`)
      results.set(requested, chosen)
      return chosen
    },
  }
}
