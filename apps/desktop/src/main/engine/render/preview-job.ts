import { overseasKeeps, overseasDuration } from '../overseas/expand.ts'
import type { OverseasPlan } from '@short-cut/schema'
import { finishWhatifAudio } from './whatif-audio.ts'
import { renderLane } from './worker-mode.ts'
import type { Artifact } from '@short-cut/schema'
import { dirname } from 'node:path'
import { mkdir } from 'node:fs/promises'
import { availableH264Encoders, probeVideo } from '../analysis/cut-video.ts'
import { invalidInput } from '../errors.ts'
import type { JobHandler } from '../handlers.ts'
import type { NativeTools } from '../native-tools.ts'
import type { enginePaths } from '../paths.ts'
import { writeCameraCommands } from './camera.ts'
import { composite } from './composite.ts'
import { previewInputSchema } from './plans.ts'
import { checkRenderSource, fileArtifact, prepareComposite, prepareVisualLayout, renderMedia } from './render-job.ts'
import type { RenderDependencies } from './render-job.ts'

function checkTimes(times: number[], duration: number) {
  if (times.length > 12 || times.some((time) => time < 0 || time >= duration)) {
    throw invalidInput('미리보기 시각은 영상 범위 안에서 최대 12개까지 지정해 주세요.')
  }
}

export function previewHandler(paths: ReturnType<typeof enginePaths>, tools: NativeTools, dependencies: RenderDependencies): JobHandler {
  return {
    type: 'preview', lane: 'render', inputSchema: previewInputSchema,
    async preflight(input, project) {
      const plan = await checkRenderSource(paths, project.id, input, dependencies.catalog)
      if (Array.isArray(input.times)) {
        const duration = plan.source.kind === 'overseas' && plan.overseas?.template ? overseasDuration(overseasKeeps(plan.overseas as OverseasPlan, plan.source.durationSec)) : plan.source.kind !== 'analysis' ? plan.source.durationSec : (await probeVideo(tools, (await renderMedia(paths, project.id)).source, {
          cwd: paths.project(project.id).analysis, signal: AbortSignal.timeout(1_000), trackChild: () => () => {},
          log: { info: () => {}, error: () => {} },
        })).duration
        checkTimes(input.times, duration)
      }
      return renderLane(plan)
    },
    async run(ctx) {
      const { projectId, id } = ctx.job
      const artifact = (name: string) => paths.artifact(projectId, id, name).file
      const native = { ...ctx, cwd: ctx.jobDir }
      const timings: Record<string, number> = {}
      let phase = performance.now()
      ctx.progress('validate', 0, '미리보기 계획을 확인하는 중입니다.')
      const isVideo = ctx.input.mode === 'video'
      const requestedWidth = (ctx.input.width as number | undefined) ?? 540
      // 4:2:0 영상의 크기는 짝수가 필요하며 PNG는 요청 폭을 그대로 쓴다.
      const width = isVideo ? 2 * Math.ceil(requestedWidth / 2) : requestedWidth
      const preparation = await prepareComposite('preview', paths, tools, dependencies, ctx, width)
      const { plan } = preparation.setup
      if (width !== requestedWidth) await ctx.warn(['미리보기 영상의 폭을 짝수로 맞췄습니다.'])
      const aspectHeight = width * plan.output.height / plan.output.width
      const height = isVideo ? 2 * Math.max(1, Math.round(aspectHeight / 2)) : Math.max(1, Math.round(aspectHeight))
      const fps = isVideo ? 15 : plan.output.fps
      const output = { width, height, fps }
      const crops = await writeCameraCommands(plan, dependencies.catalog, dependencies.sceneDirectory,
        preparation.setup.track, output, preparation.duration, paths.jobFile(projectId, id, 'camera.cmd'), ctx.signal, preparation.cuts)
      const setup = await prepareVisualLayout(preparation, dependencies, tools, crops, output, ctx)
      const encoder = isVideo ? (await availableH264Encoders(tools, native))[0] : undefined
      const common = { ...preparation, setup, crops, fps, filterFile: paths.jobFile(projectId, id, 'preview.filter') }
      timings.validate = (performance.now() - phase) / 1000
      timings.load = 0
      timings.frames = 0

      async function capture(file: string, count: number, start = 0, completed = 0, total = count) {
        phase = performance.now()
        ctx.progress('load', 2 + 93 * completed / total, '미리보기 장면을 준비하는 중입니다.')
        await composite(tools, dependencies.worker, ctx, {
          ...common, encoder, output: file, count, start,
        }, () => {
          timings.load += (performance.now() - phase) / 1000
          phase = performance.now()
        }, ({ frame, layer, rgba }) => {
          dependencies.onLayerFrame?.(ctx.job, start + frame / fps, layer, rgba)
          ctx.progress('frames', 5 + 90 * (completed + frame + 1) / total, '미리보기 화면을 만드는 중입니다.')
        })
        timings.frames += (performance.now() - phase) / 1000
      }

      if (isVideo) {
        const path = artifact('preview.mp4')
        await capture(path, Math.ceil(preparation.duration * fps - 1e-7))
        phase = performance.now()
        ctx.progress('finalize', 95, '미리보기 영상을 보관하는 중입니다.')
        const whatifChecks = await finishWhatifAudio(tools, ctx, path, plan)
        const video = await fileArtifact(path, 'video', '미리보기 영상')
        timings.finalize = (performance.now() - phase) / 1000
        const artifacts: Artifact[] = [video]
        if (plan.whatif) {
          await tools.ffmpeg(['-nostdin', '-y', '-v', 'error', '-i', path, '-vf', 'fps=1,scale=135:240',
            '-start_number', '0', artifact('second-%03d.jpg')], native)
          for (let second = 0; second < Math.floor(preparation.duration); second++) {
            artifacts.push({ ...await fileArtifact(artifact(`second-${String(second).padStart(3, '0')}.jpg`), 'image', `${second}초`), timeSec: second })
          }
        }
        return { artifacts, timings, whatifChecks, fontKey: setup.fontKey }
      }

      const explicit = ctx.input.times as number[] | undefined
      const midpoints = plan.items.slice(0, 12).map(({ start, end }) => (start + end) / 2)
      const times = [...(explicit ?? (midpoints.length ? midpoints : [preparation.duration / 2]))].sort((a, b) => a - b)
      checkTimes(times, preparation.duration)
      const files = times.map((_, index) => artifact(`stills/still-${String(index + 1).padStart(2, '0')}.png`))
      await mkdir(dirname(files[0]), { recursive: true })
      for (const [index, time] of times.entries()) {
        await capture(files[index], 1, time, index, times.length)
      }
      phase = performance.now()
      ctx.progress('finalize', 95, '한눈에보기 이미지를 만드는 중입니다.')
      const contact = artifact('contact.jpg')
      const cols = Math.min(3, times.length)
      const rows = Math.ceil(times.length / cols)
      const emptyCells = cols * rows - times.length
      const sheetFilter = ['scale=270:-1',
        ...(emptyCells ? [`tpad=stop=${emptyCells}:color=0xF0F0F0`] : []),
        `tile=${cols}x${rows}`,
        ...(ctx.input.compactContact ? ["scale='min(iw,1080)':'min(ih,1080)':force_original_aspect_ratio=decrease"] : []),
      ].join(',')
      await tools.ffmpeg(['-y', '-v', 'error', '-start_number', '1', '-i', artifact('stills/still-%02d.png'),
        '-vf', sheetFilter, '-frames:v', '1', '-c:v', 'mjpeg',
        '-update', '1', contact], native)
      const artifacts: Artifact[] = await Promise.all(files.map(async (file, index) => ({
        ...await fileArtifact(file, 'image', `미리보기 ${index + 1}`), timeSec: times[index],
      })))
      artifacts.push(await fileArtifact(contact, 'image', '한눈에보기'))
      timings.finalize = (performance.now() - phase) / 1000
      return { artifacts, timings, fontKey: setup.fontKey }
    },
  }
}
