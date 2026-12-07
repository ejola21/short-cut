import { once } from 'node:events'
import { copyFile, writeFile } from 'node:fs/promises'
import { PassThrough } from 'node:stream'
import type { JobContext } from '../handlers.ts'
import type { NativeTools } from '../native-tools.ts'
import { soundWavePath } from '../paths.ts'
import { buildEffectBus } from './sound-effects.ts'
import type { TimedSoundCue } from './sound-effects.ts'
import { renderFrames } from './frame-worker.ts'
import type { CapturedFrame } from './frame-worker.ts'
import type { FrameSetup } from './frame-protocol.ts'
import { openingFilters } from './look-opening.ts'

type WorkerCommand = Parameters<typeof renderFrames>[0]
type CompositeOptions = {
  setup: FrameSetup
  source: string
  mask?: string
  filterFile: string
  count: number
  fps: number
  start?: number
  camera?: boolean
  gradeFilters?: string[]
  encoder?: string
  output: string
  poster?: string
  duration?: number
  cues?: TimedSoundCue[]
  soundDirectory?: string
  importedSoundDirectory?: string
}

const seconds = (value: number) => value.toFixed(9)

function graph(options: CompositeOptions, behind: boolean) {
  const { width, height } = options.setup.plan.output
  const size = `${width}:${height}`
  const fps = options.fps
  const start = Math.floor((options.start ?? 0) * fps + 1e-7)
  const sync = (input: string, out: string, cameraTarget: string) => {
    const camera = options.camera
      ? `sendcmd=f=${cameraTarget === 'mask' ? 'camera-mask.cmd' : 'camera.cmd'},rotate@${cameraTarget}=0:ow=iw:oh=ih,crop@${cameraTarget}=iw:ih:0:0:exact=1,`
      : ''
    // 업스트림 타임스탬프를 유지하는 동안 카메라 명령을 적용한다.
    const grade = cameraTarget === 'video' && options.gradeFilters?.length ? options.gradeFilters.join(',') + ',' : ''
    const opening = openingFilters(options.setup.plan.theme, { width, height }, cameraTarget === 'mask')
    return `${input}fps=${fps},scale=${size},setsar=1,${grade}${camera}${options.camera ? `scale=${size},setsar=1,` : ''}${opening}` +
      `tpad=stop_mode=clone:stop=1,trim=start_frame=${start}:end_frame=${start + options.count},setpts=PTS-STARTPTS${out}`
  }

  const filters = [sync('[0:v:0]', '[base]', 'video')]
  if (behind) {
    // 한 RGBA 스트림의 위쪽은 front, 아래쪽은 behind다.
    filters.push(
      `[1:v:0]format=rgba,split[f0][b0]`,
      `[f0]crop=${width}:${height}:0:0[front]`,
      `[b0]crop=${width}:${height}:0:${height},split[behind][bAlpha]`,
      sync('[2:v:0]', '[mask]', 'mask'),
      '[mask]format=gray,gblur=sigma=1,negate[outside]',
      '[bAlpha]alphaextract[alpha]',
      '[alpha][outside]blend=all_mode=multiply[visible]',
      '[behind][visible]alphamerge[masked]',
      '[base][masked]overlay=alpha=straight:format=auto:shortest=1[under]',
    )
  } else {
    filters.push('[1:v:0]format=rgba[front]')
  }
  const overlay = `[${behind ? 'under' : 'base'}][front]overlay=alpha=straight:format=auto:shortest=1`
  if (options.poster) {
    const posterFrame = Math.min(options.count - 1, Math.floor((options.duration ?? 0) * fps * 0.3))
    filters.push(`${overlay},split[video][poster0]`, `[poster0]select=eq(n\\,${posterFrame})[poster]`)
  } else {
    filters.push(`${overlay}[video]`)
  }
  return filters.join(';\n')
}

export async function composite(
  tools: NativeTools, worker: WorkerCommand, ctx: JobContext<unknown>, options: CompositeOptions,
  onLoad: () => void, onFrame: (frame: CapturedFrame) => void,
) {
  const { width, height } = options.setup.plan.output
  const controller = new AbortController()
  const signal = AbortSignal.any([ctx.signal, controller.signal])
  const pixels = new PassThrough()
  let encoder: Promise<unknown> | undefined
  let failure: unknown

  async function start(behind: boolean) {
    try {
      const cues = options.encoder ? options.cues ?? [] : []
      let filters = graph(options, behind)
      let audioMap = '0:a:0?'
      let audioArgs = ['-c:a', 'copy']
      const soundInputs: string[] = []
      if (cues.length) {
        const bus = buildEffectBus(cues, behind ? 3 : 2)
        for (const sound of bus.inputs) {
          const work = soundWavePath(ctx.jobDir, `sfx-${sound}`)
          const directory = sound.startsWith('reelycut-') ? options.importedSoundDirectory : options.soundDirectory
          await copyFile(soundWavePath(directory!, sound), work)
          soundInputs.push('-i', work)
        }
        const probe = await tools.ffprobe(['-v', 'error', '-select_streams', 'a:0', '-show_entries', 'stream=index',
          '-of', 'csv=p=0', options.source], { ...ctx, signal, cwd: ctx.jobDir })
        const mix = probe.stdout.trim()
          ? '[0:a:0]aresample=48000,aformat=channel_layouts=stereo,apad[scOriginal];[scOriginal][scFX]amix=inputs=2:normalize=0[audio]'
          : '[scFX]anull[audio]'
        filters += ';\n' + [...bus.filters, mix].join(';\n')
        audioMap = '[audio]'
        audioArgs = ['-c:a', 'aac', '-b:a', '192k', '-ar', '48000', '-ac', '2']
      }
      await writeFile(options.filterFile, filters)
      const args = [
        '-nostdin', '-y', '-v', 'error', '-filter_complex_threads', '2',
        '-i', options.source,
        '-f', 'rawvideo', '-pixel_format', 'rgba', '-video_size', `${width}x${height * (behind ? 2 : 1)}`,
        '-framerate', String(options.fps), '-i', 'pipe:0',
        ...(behind ? ['-i', options.mask!] : []), ...soundInputs,
        '-/filter_complex', options.filterFile, '-map', '[video]',
      ]
      if (options.encoder) {
        args.push('-map', audioMap, '-map_metadata', '-1', '-map_chapters', '-1',
          '-c:v', options.encoder, '-b:v', '12M', '-pix_fmt', 'yuv420p', ...audioArgs,
          '-t', seconds(options.duration ?? options.count / options.fps), '-movflags', '+faststart', options.output)
      } else {
        args.push('-c:v', 'png', '-update', '1', options.output)
      }
      if (options.poster) {
        args.push('-map', '[poster]', '-frames:v', '1', '-c:v', 'mjpeg', '-update', '1', options.poster)
      }
      await tools.ffmpeg(args, { ...ctx, signal, cwd: ctx.jobDir, stdinFrom: pixels })
    } catch (error) {
      failure = error
      controller.abort(error)
    }
  }

  try {
    await renderFrames(worker, { ...ctx, signal }, options.setup, {
      count: options.count, fps: options.fps, start: options.start,
      onReady(layers) {
        onLoad()
        encoder = start(layers.includes('behind'))
      },
    }, async (frame) => {
      signal.throwIfAborted()
      if (!pixels.write(frame.rgba)) await once(pixels, 'drain', { signal })
      onFrame(frame)
    })
    pixels.end()
    await encoder
    if (failure) throw failure
  } catch (error) {
    controller.abort(error)
    pixels.destroy()
    await encoder
    throw failure ?? error
  }
}
