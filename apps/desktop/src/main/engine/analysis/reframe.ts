import { join } from 'node:path'
import { writeFile } from 'node:fs/promises'
import type { Track } from '@short-cut/schema'
import type { NativeTools, ToolContext } from '../native-tools.ts'
import { availableH264Encoders, probeVideo } from './cut-video.ts'

const width = 1080
const height = 1920
const target = 0.27
const head = 0.36
const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value))
const even = (value: number) => Math.round(value / 2) * 2
import type { ReframeDecision } from '../../../shared/workflow.ts'
export type { ReframeDecision } from '../../../shared/workflow.ts'
type Offset = { x: number; y: number }
type Geometry = { width: number; height: number; offsets: Offset[]; frames: Track['frames'] }

export function planReframe(source: { width: number; height: number }, track: Track, enabled: boolean):
  { decision: ReframeDecision; geometry?: Geometry } {
  if (!enabled) return { decision: { applied: false, reason: 'disabled' } }
  const widths = track.frames.flatMap(({ face }) => face && face.w > 0 ? [face.w] : []).sort((a, b) => a - b)
  const median = widths.length ? (widths[Math.floor((widths.length - 1) / 2)] + widths[Math.floor(widths.length / 2)]) / 2 : 0
  const landscape = source.width > source.height
  if (!landscape && median <= 1 / 3) return { decision: { applied: false, reason: 'portrait' } }

  const scale = median ? clamp(width * target / (source.width * median), 0.3, 3) : width / source.width
  const fgWidth = Math.max(2, even(source.width * scale))
  const fgHeight = Math.max(2, even(source.height * scale))
  const first = track.frames.find(({ face }) => face)?.face
  let cx = first?.cx ?? 0.5
  let cy = first?.cy ?? 0.5
  const follow = 1 - Math.exp(-1 / (0.5 * track.fps))
  const offsets = track.frames.map(({ face }) => {
    if (face) {
      cx += (face.cx - cx) * follow
      cy += (face.cy - cy) * follow
    }
    return {
      x: even(fgWidth >= width ? clamp(width / 2 - cx * fgWidth, width - fgWidth, 0) : (width - fgWidth) / 2),
      y: even(fgHeight >= height ? clamp(height * head - cy * fgHeight, height - fgHeight, 0) :
        clamp(height * head - cy * fgHeight, 0, height - fgHeight)),
    }
  })
  const frames = track.frames.map(({ t, face }, index) => {
    const { x, y } = offsets[index]
    return { t, face: face && { ...face,
      cx: (x + face.cx * fgWidth) / width, cy: (y + face.cy * fgHeight) / height,
      w: face.w * fgWidth / width, h: face.h * fgHeight / height,
    } }
  })
  return { decision: { applied: true, reason: landscape ? 'landscape' : 'close_face' },
    geometry: { width: fgWidth, height: fgHeight, offsets, frames } }
}

async function writeFilter(name: string, geometry: Geometry, mask: boolean, ctx: ToolContext) {
  const commands = `${name}.cmd`
  const filter = `${name}.filter`
  const { offsets, frames } = geometry
  const first = offsets[0] ?? { x: 0, y: 0 }
  const timeline = offsets.flatMap(({ x, y }, i) => !i || (offsets[i - 1].x === x && offsets[i - 1].y === y) ? [] :
    [`${Math.max(0, frames[i].t - 0.0005).toFixed(6)} overlay@follow x ${x},overlay@follow y ${y};`])
  if (timeline.length) await writeFile(join(ctx.cwd, commands), timeline.join('\n'))
  const input = timeline.length ? `sendcmd=f=${commands},` : ''
  // LGPL builds have avgblur/lut for the reference's five box passes and 15% dimming.
  const blur = Array(5).fill('avgblur=sizeX=30:sizeY=30').join(',')
  const backdrop = mask ? `scale=${width}:${height},lut=y=0` :
    `scale=${width}:${height}:force_original_aspect_ratio=increase,crop=${width}:${height},${blur},lut=y=clipval-38.25`
  await writeFile(join(ctx.cwd, filter),
    `[0:v]setpts=PTS-STARTPTS,${mask ? 'format=yuv444p,' : ''}${input}split[back][front];` +
    `[back]${backdrop}[bg];[front]scale=${geometry.width}:${geometry.height}[fg];` +
    `[bg][fg]overlay@follow=x=${first.x}:y=${first.y}:shortest=1${mask ? ':format=yuv444,scale=540:960:in_range=full:out_range=full,format=gray' : ''},setsar=1[out]`)
  return filter
}

export async function reframeVideo(tools: NativeTools, source: string, track: Track, sourceMask: string | undefined,
  output: { video: string; track: string; mask: string }, enabled: boolean, ctx: ToolContext) {
  if (!enabled) return { applied: false, reason: 'disabled' } as const
  const media = await probeVideo(tools, source, ctx)
  const { decision, geometry } = planReframe(media, track, enabled)
  if (!geometry) return decision
  const filter = await writeFilter('reframe', geometry, false, ctx)
  const encoders = await availableH264Encoders(tools, ctx)
  for (const [index, encoder] of encoders.entries()) {
    try {
      await tools.ffmpeg(['-nostdin', '-y', '-v', 'error', '-i', source, '-/filter_complex', filter,
        '-map', '[out]', '-map', '0:a:0?', '-map_metadata', '-1', '-map_chapters', '-1', '-c:a', 'copy',
        '-c:v', encoder, '-pix_fmt', 'yuv420p', '-b:v', String(Math.max(16_000_000, media.bitrate)),
        '-fps_mode', 'passthrough', '-movflags', '+faststart', output.video], ctx)
      break
    } catch (error) {
      if (ctx.signal.aborted || index === encoders.length - 1) throw error
      ctx.log.info('reframe_encoder_fallback')
    }
  }
  if (sourceMask) {
    const maskFilter = await writeFilter('reframe-mask', geometry, true, ctx)
    await tools.ffmpeg(['-nostdin', '-y', '-v', 'error', '-i', sourceMask, '-/filter_complex', maskFilter,
      '-map', '[out]', '-c:v', 'ffv1', '-pix_fmt', 'gray', output.mask], ctx)
  }
  await writeFile(output.track, JSON.stringify({ ...track, frames: geometry.frames }))
  return decision
}
