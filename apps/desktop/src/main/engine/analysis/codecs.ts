import { ApiError } from '../errors.ts'
import type { NativeTools, ToolContext } from '../native-tools.ts'

type Stream = { codec_type: string; codec_name?: string }

export async function assertSourceDecodable(tools: NativeTools, source: string, ctx: ToolContext) {
  const probe = await tools.ffprobe([
    '-v', 'error', '-show_entries', 'stream=codec_type,codec_name', '-of', 'json', source,
  ], ctx)
  const { streams } = JSON.parse(probe.stdout) as { streams: Stream[] }
  // 분석은 첫 영상과 첫 소리 트랙만 사용한다. 자막과 다른 트랙은 검사하지 않는다.
  const selected = ['video', 'audio'].flatMap((type) => streams.find((stream) => stream.codec_type === type) ?? [])
  if (!selected.length) return
  const { stdout } = await tools.ffmpeg(['-hide_banner', '-decoders'], ctx)
  const codecs = new Set<string>()
  for (const line of stdout.split('\n')) {
    const decoder = /^\s*[VA]\S{5}\s+(\S+)\s+(.+)$/u.exec(line)
    if (!decoder) continue
    const [, name, description] = decoder
    // native av1은 하드웨어가 필요하다. 기본 분석 경로는 소프트웨어 해독을 사용한다.
    if (name === 'av1' || /_(?:cuvid|qsv|v4l2m2m|mediacodec)$/u.test(name)) continue
    codecs.add(/\(codec ([\w]+)\)/u.exec(description)?.[1] ?? name)
  }
  if (selected.some(({ codec_name }) => !codec_name || !codecs.has(codec_name))) {
    throw new ApiError(400, 'unsupported_codec', '이 영상 형식은 열 수 없어요.')
  }
}
