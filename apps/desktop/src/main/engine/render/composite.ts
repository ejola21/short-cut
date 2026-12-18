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
import { splitGrade } from './grade.ts'
import type { GradeStage } from './grade.ts'
import { cameraFilter, frameRanges } from './camera.ts'
import type { CameraCrop } from './layout.ts'
import { openingFilters } from './look-opening.ts'
import { panelEnable, stackVideoPanels } from './video-panels.ts'
import type { VideoPanels } from './video-panels.ts'

type WorkerCommand = Parameters<typeof renderFrames>[0]
type CompositeOptions = {
  setup: FrameSetup
  source: string
  mask?: string
  filterFile: string
  count: number
  fps: number
  start?: number
  crops: CameraCrop[]
  gradeFilters?: GradeStage[]
  panels?: VideoPanels
  encoder?: string
  output: string
  poster?: string
  duration?: number
  cues?: TimedSoundCue[]
  soundDirectory?: string
  importedSoundDirectory?: string
}

const seconds = (value: number) => value.toFixed(9)

export function compositeGraph(options: CompositeOptions, behind: boolean, head: boolean) {
  const { width, height } = options.setup.plan.output
  const size = `${width}:${height}`
  const fps = options.fps
  const start = Math.floor((options.start ?? 0) * fps + 1e-7)
  const timeline = `tpad=stop_mode=clone:stop=1,trim=start_frame=${start}:end_frame=${start + options.count},setpts=PTS-STARTPTS`
  const { crops } = options
  const hasFill = crops.some(({ fill }) => fill && fill !== 'none')
  const hasBlurFill = crops.some(({ fill }) => fill === 'blur')
  const camera = cameraFilter(crops, { width, height }, false, hasFill)
  const opening = openingFilters(options.setup.plan.theme, { width, height })
  const normalize = `fps=${fps},scale=${size},setsar=1`
  const { branches: filters, source } = splitGrade(options.gradeFilters ?? [], `[0:v:0]${normalize}`, { width, height })
  const base = options.panels ? 'null[scFramed]' : `${timeline}[base]`
  if (hasFill) {
    filters.push(`${source},split[scForeground][scBackground]`,
      `[scForeground]format=rgba,${camera}null[scCamera]`)
    const blur = hasBlurFill
      ? `gblur=sigma=${Math.max(1, width * 0.026)}:steps=3:enable='${frameRanges(crops, ({ fill }) => fill === 'blur')}',` : ''
    const solid = frameRanges(crops, ({ fill }) => fill !== 'blur')
    // The foreground sendcmd runs in its own framesync branch, so colors use their own commands.
    filters.push(`[scBackground]${blur}sendcmd=f=camera-fill.cmd,drawbox@camera-fill=color=black:t=fill:enable='${solid}'[scFill]`,
      `[scFill][scCamera]overlay=format=auto:shortest=1,${opening}${base}`)
  } else {
    filters.push(`${source},${camera}${opening}${base}`)
  }
  if (options.panels) filters.push(...stackVideoPanels(options.panels, { width, height }), `[scPanelVideo]${timeline}[base]`)
  const behindEnable = options.panels ? `:enable='not(${panelEnable(options.panels, start / fps)})'` : ''
  if (behind) {
    // 한 RGBA 스트림의 위쪽은 front, 아래쪽은 behind다.
    filters.push(
      `[1:v:0]format=rgba,split=${head ? '3[f0][b0][h0]' : '2[f0][b0]'}`,
      `[f0]crop=${width}:${height}:0:0[front]`,
      `[b0]crop=${width}:${height}:0:${height},split[behind][bAlpha]`,
      `[2:v:0]${normalize},${cameraFilter(crops, { width, height }, true)}${openingFilters(options.setup.plan.theme, { width, height }, true)}null[mask0]`,
      ...(head ? [
        '[mask0]format=gray,split=3[person][headMask][headBox]',
        '[headBox]lut=y=0,sendcmd=f=head-mask.cmd,drawbox@head=x=-2:y=-2:w=1:h=1:color=white:t=fill[headRect]',
        `[headMask][headRect]blend=all_mode=multiply,${timeline},gblur=sigma=1,negate[outsideHead]`,
      ] : []),
      `[${head ? 'person' : 'mask0'}]${timeline},format=gray,gblur=sigma=1,negate[outside]`,
      '[bAlpha]alphaextract[alpha]',
      '[alpha][outside]blend=all_mode=multiply[visible]',
      '[behind][visible]alphamerge[masked]',
      `[base][masked]overlay=alpha=straight:format=auto:shortest=1${behindEnable}[under]`,
    )
  } else {
    filters.push('[1:v:0]format=rgba[front]')
  }
  if (head) filters.push(
    `[h0]crop=${width}:${height}:0:${2 * height},split[head][hAlpha]`,
    '[hAlpha]alphaextract[headAlpha]',
    '[headAlpha][outsideHead]blend=all_mode=multiply[visibleHead]',
    '[head][visibleHead]alphamerge[maskedHead]',
    `[under][maskedHead]overlay=alpha=straight:format=auto:shortest=1${behindEnable}[underHead]`,
  )
  const overlay = `[${head ? 'underHead' : behind ? 'under' : 'base'}][front]overlay=alpha=straight:format=auto:shortest=1`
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

  async function start(behind: boolean, head: boolean) {
    try {
      const cues = options.encoder ? options.cues ?? [] : []
      let filters = compositeGraph(options, behind, head)
      let audioMap = '0:a:0?'
      let audioArgs = ['-c:a', 'copy']
      const soundInputs: string[] = []
      if (cues.length) {
        const bus = buildEffectBus(cues, behind ? 3 : 2, options.setup.plan.source?.kind === 'whatif')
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
        '-f', 'rawvideo', '-pixel_format', 'rgba', '-video_size', `${width}x${height * (head ? 3 : behind ? 2 : 1)}`,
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
        encoder = start(layers.includes('behind'), layers.includes('head'))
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
