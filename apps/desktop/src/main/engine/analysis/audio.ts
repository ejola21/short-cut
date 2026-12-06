import { ApiError } from '../errors.ts'
import type { NativeTools, ToolContext } from '../native-tools.ts'
import { analysisParams } from './cut-params.ts'

export type Span = { start: number; end: number }

export async function extractAudio(tools: NativeTools, source: string, target: string, ctx: ToolContext) {
  const stream = await tools.ffprobe([
    '-v', 'error', '-select_streams', 'a:0', '-show_entries', 'stream=index', '-of', 'csv=p=0', source,
  ], ctx)
  if (!stream.stdout.trim()) throw new ApiError(400, 'no_audio', '영상에 소리가 없어요')
  await tools.ffmpeg([
    '-nostdin', '-y', '-v', 'error', '-i', source, '-map', '0:a:0', '-ac', '1', '-ar', '16000', '-c:a', 'pcm_s16le', target,
  ], ctx)
}

export async function detectSilences(tools: NativeTools, audio: string, ctx: ToolContext): Promise<Span[]> {
  const { silenceDb, silenceMinSec } = analysisParams
  const silences: Span[] = []
  let start: number | undefined
  await tools.ffmpeg([
    '-nostdin', '-nostats', '-hide_banner', '-i', audio,
    '-af', `silencedetect=noise=${silenceDb}dB:d=${silenceMinSec}`, '-f', 'null', '-',
  ], {
    ...ctx,
    onStderrLine(line) {
      const opening = /silence_start:\s*(-?[\d.]+(?:e[+-]?\d+)?)/i.exec(line)
      const closing = /silence_end:\s*(-?[\d.]+(?:e[+-]?\d+)?)/i.exec(line)
      if (opening) start = Number(opening[1])
      if (closing && start !== undefined) {
        const end = Number(closing[1])
        if (end > start) silences.push({ start: Math.max(0, start), end })
        start = undefined
      }
    },
  })
  return silences
}
