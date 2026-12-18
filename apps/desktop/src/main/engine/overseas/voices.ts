import { spawn } from 'node:child_process'
import { copyFile, mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import type { JobContext } from '../handlers.ts'
import type { NativeTools } from '../native-tools.ts'
import { ApiError } from '../errors.ts'
import { isAsciiPath, isReadableFile } from '../paths.ts'

export type VoiceProvider = 'builtin' | 'alibaba'
export type VoiceContext = Pick<JobContext<unknown>, 'signal' | 'trackChild' | 'log'>
export type VoiceDependencies = {
  getKey?: () => Promise<string | undefined>
  provider?: () => VoiceProvider
  // Injectable boundaries keep tests offline and independent of installed system voices.
  builtin?: (text: string, voice: string, target: string, ctx: VoiceContext) => Promise<void>
  fetch?: typeof globalThis.fetch
  platform?: NodeJS.Platform
}
export const alibabaVoices = ['longanlingxin', 'longanlufeng'] as const
export const builtinVoice = (platform = process.platform) => platform === 'win32' ? 'Heami' : 'Yuna'
export const previewFile = (directory: string, provider: VoiceProvider, voice: string) => join(directory, 'voice-previews', `${provider}-${voice}.wav`)
export async function listVoices(directory: string, platform = process.platform) {
  return Promise.all([
    { provider: 'builtin' as const, id: builtinVoice(platform), name: '내장 한국어', default: true },
    ...alibabaVoices.map((id, index) => ({ provider: 'alibaba' as const, id, name: index ? '알리바바 남성' : '알리바바 여성', default: !index })),
  ].map(async (voice) => {
    const previewPath = previewFile(directory, voice.provider, voice.id)
    return { ...voice, previewPath, previewAvailable: await isReadableFile(previewPath) }
  }))
}

async function run(program: string, args: string[], ctx: VoiceContext) {
  ctx.signal.throwIfAborted()
  await new Promise<void>((resolve, reject) => {
    const child = spawn(program, args, { stdio: 'ignore', windowsHide: true })
    const release = ctx.trackChild(child)
    const abort = () => { child.kill() }
    ctx.signal.addEventListener('abort', abort, { once: true })
    if (ctx.signal.aborted) abort()
    child.once('error', reject)
    child.once('close', (code) => {
      release()
      ctx.signal.removeEventListener('abort', abort)
      if (ctx.signal.aborted) reject(ctx.signal.reason)
      else if (code !== 0) reject(new Error('내장 한국어 음성을 만들 수 없어요.'))
      else resolve()
    })
  })
}

export async function systemVoice(text: string, voice: string, target: string, ctx: VoiceContext, platform = process.platform) {
  if (platform === 'darwin') {
    // Pass text through a file: no shell expansion or interpretation of leading options.
    const input = target + '.txt'
    await writeFile(input, text, { mode: 0o600, signal: ctx.signal })
    await run('/usr/bin/say', ['-v', voice, '-o', target, '-f', input], ctx)
  } else if (platform === 'win32') {
    const input = target + '.txt'
    await writeFile(input, text, { mode: 0o600, signal: ctx.signal })
    const literal = (s: string) => "'" + s.replaceAll("'", "''") + "'"
    const script = `Add-Type -AssemblyName System.Speech; $s = New-Object System.Speech.Synthesis.SpeechSynthesizer; try { $v = $s.GetInstalledVoices() | Where-Object { $_.Enabled -and $_.VoiceInfo.Culture.Name -eq 'ko-KR' } | Select-Object -First 1; if (-not $v) { throw '한국어 목소리 설치 필요' }; $s.SelectVoice($v.VoiceInfo.Name); $s.SetOutputToWaveFile(${literal(target)}); $s.Speak([System.IO.File]::ReadAllText(${literal(input)})) } finally { $s.Dispose() }`
    const executable = join(process.env.SystemRoot ?? 'C:\\Windows', 'System32', 'WindowsPowerShell', 'v1.0', 'powershell.exe')
    await run(executable, ['-NoProfile', '-NonInteractive', '-EncodedCommand', Buffer.from(script, 'utf16le').toString('base64')], ctx)
  } else throw new ApiError(503, 'voice_unavailable', '이 운영체제에서는 내장 한국어 음성을 사용할 수 없어요.')
}

async function limitedBody(response: Response, signal: AbortSignal, limit: number) {
  if (!response.ok || !response.body) throw new Error('음성 응답을 받지 못했어요.')
  const reader = response.body.getReader()
  const chunks: Uint8Array[] = []
  let size = 0
  try {
    for (;;) {
      signal.throwIfAborted()
      const { done, value } = await reader.read()
      if (done) break
      size += value.byteLength
      if (size > limit) throw new Error('음성 응답이 너무 커요.')
      chunks.push(value)
    }
    return Buffer.concat(chunks)
  } finally { await reader.cancel().catch(() => undefined) }
}

export async function alibabaVoice(text: string, voice: string, target: string, ctx: VoiceContext, dependencies: VoiceDependencies) {
  const key = await dependencies.getKey?.()
  if (!key) throw new Error('알리바바 음성 키가 없어요.')
  const fetcher = dependencies.fetch ?? globalThis.fetch
  const signal = AbortSignal.any([ctx.signal, AbortSignal.timeout(30_000)])
  const response = await fetcher('https://token-plan.ap-southeast-1.maas.aliyuncs.com/api/v1/services/audio/tts/SpeechSynthesizer', {
    method: 'POST', redirect: 'error', headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' }, signal,
    body: JSON.stringify({ model: 'qwen-audio-3.0-tts-plus', input: { text, voice, format: 'wav', sample_rate: 24000, language_hints: ['ko'] } }),
  })
  const payload = JSON.parse((await limitedBody(response, signal, 1024 * 1024)).toString('utf8')) as { output?: { audio?: { url?: string } } }
  const url = new URL(payload.output?.audio?.url ?? '')
  // Audio URLs are provider data. Never forward the API key to the download host.
  if (url.protocol !== 'https:' || url.username || url.password || !(url.hostname.endsWith('.aliyuncs.com') || url.hostname.endsWith('.alicdn.com'))) throw new Error('음성 다운로드 주소를 확인할 수 없어요.')
  const audio = await fetcher(url, { signal, redirect: 'error' })
  await writeFile(target, await limitedBody(audio, signal, 32 * 1024 * 1024), { mode: 0o600, signal })
}

// Measure normalized PCM bytes, never the untrusted duration in the downloaded WAV header.
export async function waveDuration(file: string) {
  const bytes = await readFile(file)
  if (bytes.toString('ascii', 0, 4) !== 'RIFF' || bytes.toString('ascii', 8, 12) !== 'WAVE') throw new Error('음성 WAV 형식이 올바르지 않아요.')
  let rate = 0
  for (let p = 12; p + 8 <= bytes.length;) {
    const size = bytes.readUInt32LE(p + 4), start = p + 8
    if (start + size > bytes.length) throw new Error('음성 파일이 끝나지 않았어요.')
    const id = bytes.toString('ascii', p, p + 4)
    if (id === 'fmt ' && size >= 16) {
      if (bytes.readUInt16LE(start) !== 1 || bytes.readUInt16LE(start + 2) !== 1 || bytes.readUInt32LE(start + 4) !== 48000 || bytes.readUInt16LE(start + 14) !== 16) throw new Error('48kHz PCM 음성을 확인해 주세요.')
      rate = bytes.readUInt32LE(start + 8)
      if (rate !== 96000) throw new Error('음성 표본 속도를 확인해 주세요.')
    }
    if (id === 'data' && rate && size > 0 && size % 2 === 0) return size / rate
    p = start + size + size % 2
  }
  throw new Error('음성 길이를 측정할 수 없어요.')
}

export function voiceGenerator(tools: NativeTools, dependencies: VoiceDependencies = {}) {
  return async (text: string, requested: string, provider: VoiceProvider, output: string, ctx: VoiceContext) => {
    const platform = dependencies.platform ?? process.platform
    // Windows installations under Korean user names use the ASCII system temp root.
    const root = platform === 'win32' && !isAsciiPath(tmpdir()) ? join(process.env.SystemRoot ?? 'C:\\Windows', 'Temp') : tmpdir()
    if (!isAsciiPath(root)) throw new ApiError(503, 'voice_unavailable', '음성을 만들 ASCII 임시 폴더가 필요해요.')
    const scratch = await mkdtemp(join(root, 'short-cut-voice-'))
    const raw = join(scratch, platform === 'darwin' ? 'source.aiff' : 'source.wav')
    const normalized = join(scratch, 'voice.wav')
    const voice = provider === 'alibaba' ? (alibabaVoices.includes(requested as typeof alibabaVoices[number]) ? requested : alibabaVoices[0]) : builtinVoice(platform)
    const timed = { ...ctx, signal: AbortSignal.any([ctx.signal, AbortSignal.timeout(45_000)]) }
    try {
      if (provider === 'alibaba') await alibabaVoice(text, voice, raw, timed, dependencies)
      else await (dependencies.builtin ?? ((...args) => systemVoice(...args, platform)))(text, voice, raw, timed)
      await tools.ffmpeg(['-nostdin', '-y', '-v', 'error', ...(provider === 'alibaba' ? ['-ignore_length', '1'] : []), '-i', raw, '-ac', '1', '-ar', '48000', '-c:a', 'pcm_s16le', normalized], { ...timed, cwd: scratch })
      const duration = await waveDuration(normalized)
      ctx.signal.throwIfAborted()
      await copyFile(normalized, output)
      return { voice, duration }
    } finally { await rm(scratch, { recursive: true, force: true }) }
  }
}

export async function cachePreview(directory: string, provider: VoiceProvider, voice: string, file: string) {
  const target = previewFile(directory, provider, voice)
  await mkdir(join(directory, 'voice-previews'), { recursive: true })
  await copyFile(file, target)
}
