import { writeFile } from 'node:fs/promises'
import type { CutList, Transcript, TranscriptWord } from '@short-cut/schema'
import { ApiError, invalidInput } from '../errors.ts'
import type { NativeTools, ToolContext } from '../native-tools.ts'

type VideoStream = {
  width: number
  height: number
  avg_frame_rate: string
  r_frame_rate: string
  bit_rate?: string
}
type VideoProbe = { streams: VideoStream[]; format: { bit_rate?: string; duration?: string } }
const frameRate = (ratio: string) => {
  const [numerator, denominator] = ratio.split('/').map(Number)
  return numerator / denominator
}

export async function probeVideo(tools: NativeTools, path: string, ctx: ToolContext) {
  const probe = await tools.ffprobe([
    '-v', 'error', '-select_streams', 'v:0',
    '-show_entries', 'stream=width,height,avg_frame_rate,r_frame_rate,bit_rate:format=bit_rate,duration', '-of', 'json', path,
  ], ctx)
  const { streams, format } = JSON.parse(probe.stdout) as VideoProbe
  const stream = streams[0]
  if (!stream) throw invalidInput('영상 트랙을 찾을 수 없습니다.')
  const avg = frameRate(stream.avg_frame_rate)
  const nominal = frameRate(stream.r_frame_rate)
  const reported = Number.isFinite(avg) && avg > 0 ? avg : nominal
  if (!Number.isFinite(reported) || reported <= 0) throw invalidInput('영상의 프레임률을 읽을 수 없습니다.')
  const variable = Number.isFinite(avg) && Math.abs(avg - nominal) > 1e-4
  const fps = variable ? Math.max(1, Math.min(60, Math.round(reported))) : reported
  return {
    width: stream.width, height: stream.height, fps,
    fpsExpression: variable ? String(fps) : Number.isFinite(avg) && avg > 0 ? stream.avg_frame_rate : stream.r_frame_rate,
    bitrate: Number(stream.bit_rate ?? format.bit_rate) || 0,
    duration: Number(format.duration) || 0,
  }
}

const encoderOrder = (platform: NodeJS.Platform) => [
  ...(platform === 'darwin' ? ['h264_videotoolbox'] : platform === 'win32' ? ['h264_mf'] : []),
  'libopenh264',
]

export async function availableH264Encoders(tools: NativeTools, ctx: ToolContext, platform = process.platform) {
  const { stdout } = await tools.ffmpeg(['-hide_banner', '-encoders'], ctx)
  const names = new Set(stdout.split('\n').map((line) => /^\s*V\S*\s+(\S+)/.exec(line)?.[1]))
  const encoders = encoderOrder(platform).filter((encoder) => names.has(encoder))
  if (!encoders.length) throw new ApiError(503, 'runtime_missing', 'H.264 영상 인코더를 준비해 주세요.', true)
  return encoders
}

const time = (seconds: number) => seconds.toFixed(9)

export async function applyCuts(
  tools: NativeTools, source: string, output: string, filterFile: string, cutlist: CutList, ctx: ToolContext,
) {
  const { fps, fpsExpression, bitrate, duration } = await probeVideo(tools, source, ctx)
  if (duration && cutlist.sourceDurationSec > duration + 1 / fps) {
    throw invalidInput('컷 목록이 원본 영상 길이를 벗어납니다.')
  }
  const encoders = await availableH264Encoders(tools, ctx)

  const graph: string[] = []
  const video: string[] = []
  const audio: string[] = []
  let elapsed = 0
  for (const [index, keep] of cutlist.keeps.entries()) {
    const outputStart = Math.round(elapsed * fps)
    elapsed += keep.end - keep.start
    const count = Math.round(elapsed * fps) - outputStart
    audio.push(`[a${index}]`)
    graph.push(`[0:a:0]atrim=start=${time(keep.start)}:end=${time(keep.end)},asetpts=PTS-STARTPTS[a${index}]`)
    if (count <= 0) continue
    const start = Math.ceil(keep.start * fps - 1e-7)
    const end = Math.ceil(keep.end * fps - 1e-7)
    // 각 경계에서 누적 길이를 한 번만 반올림해 컷이 많아도 오차가 쌓이지 않게 한다.
    const first = Math.min(start, end - 1)
    const pad = Math.max(0, count - (end - first))
    video.push(`[v${index}]`)
    graph.push(`[0:v:0]fps=${fpsExpression},trim=start_frame=${first}:end_frame=${end},setpts=PTS-STARTPTS,tpad=stop_mode=clone:stop=${pad},trim=end_frame=${count}[v${index}]`)
  }
  if (!video.length) throw invalidInput('컷을 적용한 뒤 영상이 한 프레임 이상 남아야 합니다.')
  graph.push(`${video.join('')}concat=n=${video.length}:v=1:a=0,settb=expr=1/(${fpsExpression}),setpts=N[video]`)
  graph.push(`${audio.join('')}concat=n=${audio.length}:v=0:a=1[audio]`)
  await writeFile(filterFile, graph.join(';\n'))
  for (const [index, encoder] of encoders.entries()) {
    try {
      await tools.ffmpeg([
        '-nostdin', '-y', '-v', 'error', '-i', source, '-/filter_complex', filterFile,
        '-map', '[video]', '-map', '[audio]', '-map_metadata', '-1', '-map_chapters', '-1', '-c:v', encoder, '-pix_fmt', 'yuv420p',
        '-r', fpsExpression, '-b:v', String(Math.max(16_000_000, bitrate)),
        '-c:a', 'aac', '-b:a', '192k', '-movflags', '+faststart', output,
      ], ctx)
      return
    } catch (error) {
      if (ctx.signal.aborted || index === encoders.length - 1) throw error
      ctx.log.info('cut_encoder_fallback')
    }
  }
}

export function remapTranscript(transcript: Transcript, cutlist: CutList): Transcript {
  let duration = 0
  const keeps = cutlist.keeps.map(({ start, end }) => {
    const keep = { start, end, offset: duration - start }
    duration += end - start
    return keep
  })

  function remapWord(word: TranscriptWord): TranscriptWord | undefined {
    let kept: TranscriptWord | undefined
    let longest = 0
    for (const keep of keeps) {
      if (keep.start >= word.end) break
      const start = Math.max(word.start, keep.start)
      const end = Math.min(word.end, keep.end)
      if (end - start > longest + 1e-9) {
        longest = end - start
        kept = { ...word, start: start + keep.offset, end: end + keep.offset }
      }
    }
    return kept
  }

  const segments = transcript.segments.flatMap((segment) => {
    const words = segment.words.flatMap((word) => remapWord(word) ?? [])
    if (!words.length) return []
    return [{
      ...segment, language: segment.language ?? transcript.language, words, start: words[0].start, end: Math.max(...words.map((word) => word.end)),
      text: words.map((word) => word.text).join(' '),
    }]
  })
  return { ...transcript, durationSec: cutlist.outputDurationSec, segments }
}
