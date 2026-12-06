import { spawn } from 'node:child_process'
import { constants } from 'node:fs'
import type { Readable, Writable } from 'node:stream'
import { pipeline } from 'node:stream/promises'
import { createInterface } from 'node:readline'
import type { Health } from '@short-cut/schema'
import { ApiError } from './errors.ts'
import type { JobContext } from './handlers.ts'
import { isAsciiPath, isReadableFile } from './paths.ts'
import type { NativeTool, nativePaths } from './paths.ts'

export type ToolState = 'ready' | 'missing'
export type ToolContext = Pick<JobContext<unknown>, 'signal' | 'trackChild' | 'log'> & {
  cwd: string
  stdoutTo?: Writable
  stdinFrom?: Readable
  onStderrLine?: (line: string) => void
}
export type ToolResult = { stdout: string; stderr: string }

export interface NativeTools {
  ffmpeg(args: string[], ctx: ToolContext): Promise<ToolResult>
  ffprobe(args: string[], ctx: ToolContext): Promise<ToolResult>
  whisper(args: string[], ctx: ToolContext): Promise<ToolResult>
  status(): Promise<{ ffmpeg: ToolState; whisper: ToolState }>
}

const names = { ffmpeg: 'FFmpeg', ffprobe: 'FFprobe', whisper: '받아쓰기 도구' }
const executableReady = (path?: string) => Boolean(path && isAsciiPath(path)) && isReadableFile(path, constants.X_OK)
const state = (ready: boolean): ToolState => ready ? 'ready' : 'missing'
const tailLength = 64 * 1024

export function createNativeTools(paths: ReturnType<typeof nativePaths>): NativeTools & {
  runtimeStatus(): Promise<Health['runtime']>
} {
  async function run(tool: NativeTool, args: string[], ctx: ToolContext): Promise<ToolResult> {
    ctx.signal.throwIfAborted()
    const executable = paths.executable(tool)
    if (!executable || !await executableReady(executable)) {
      throw new ApiError(503, 'runtime_missing', `${names[tool]} 실행 파일을 준비해 주세요.`, true)
    }
    if (!isAsciiPath(ctx.cwd) || args.some((arg) => arg !== '' && !isAsciiPath(arg))) {
      throw new ApiError(400, 'invalid_input', '네이티브 도구에는 ASCII 작업 경로를 사용해 주세요.')
    }
    ctx.signal.throwIfAborted()

    return new Promise((resolve, reject) => {
      const child = spawn(executable, args, { cwd: ctx.cwd, stdio: ['pipe', 'pipe', 'pipe'], windowsHide: true })
      const release = ctx.trackChild(child)
      const terminate = () => { child.kill() }
      ctx.signal.addEventListener('abort', terminate, { once: true })

      let stdout = ''
      let stderr = ''
      let failure: unknown
      const input = ctx.stdinFrom && pipeline(ctx.stdinFrom, child.stdin, { signal: ctx.signal }).catch((error) => {
        failure ??= error
        terminate()
      })
      if (!input) child.stdin.end()
      const output = ctx.stdoutTo
        ? pipeline(child.stdout, ctx.stdoutTo, { signal: ctx.signal }).catch((error) => {
          failure ??= error
          terminate()
        })
        : undefined
      if (!output) child.stdout.setEncoding('utf8').on('data', (chunk: string) => {
        stdout = (stdout + chunk).slice(-tailLength)
      })
      const lines = createInterface({ input: child.stderr })
      lines.on('line', (line) => {
        stderr = (stderr + line + '\n').slice(-tailLength)
        if (failure) return
        try {
          ctx.onStderrLine?.(line)
        } catch (error) {
          failure = error
          terminate()
        }
      })
      child.on('error', (error) => { failure ??= error })
      child.once('close', async (code) => {
        await Promise.all([input, output])
        release()
        ctx.signal.removeEventListener('abort', terminate)
        if (ctx.signal.aborted) return reject(ctx.signal.reason)
        if (failure || code !== 0) {
          ctx.log.error(`native_${tool}_failed`)
          return reject(new ApiError(500, 'internal', `${names[tool]} 실행을 마치지 못했습니다.`, true))
        }
        resolve({ stdout, stderr })
      })
    })
  }

  async function status() {
    const [ffmpeg, ffprobe, whisper] = await Promise.all(
      (['ffmpeg', 'ffprobe', 'whisper'] as const).map((tool) => executableReady(paths.executable(tool))),
    )
    return { ffmpeg: state(ffmpeg && ffprobe), whisper: state(whisper) }
  }

  return {
    ffmpeg: (args, ctx) => run('ffmpeg', args, ctx),
    ffprobe: (args, ctx) => run('ffprobe', args, ctx),
    whisper: (args, ctx) => run('whisper', args, ctx),
    status,
    async runtimeStatus() {
      const [tools, small, medium] = await Promise.all([
        status(), isReadableFile(paths.model('small')), isReadableFile(paths.model('medium')),
      ])
      return { tools, models: { whisperSmall: state(small), whisperMedium: state(medium) } }
    },
  }
}
