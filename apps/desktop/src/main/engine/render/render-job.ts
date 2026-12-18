import { readNarrationDurations, prepareOverseasMedia } from '../overseas/media.ts'
import { expandOverseas } from '../overseas/expand.ts'
import type { OverseasPlan, Project } from '@short-cut/schema'
import { requireRights } from '../overseas/rights.ts'
import { finishWhatifAudio } from './whatif-audio.ts'
import { whatifCaptions } from '../../../shared/whatif-delivery.ts'
import { renderLane } from './worker-mode.ts'
import { constants } from 'node:fs'
import { copyFile, mkdir, stat, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import type { Artifact, CutList, Job, SceneCatalog, Track } from '@short-cut/schema'
import { availableH264Encoders, probeVideo } from '../analysis/cut-video.ts'
import { invalidInput } from '../errors.ts'
import { readTranscript } from '../analysis/transcript.ts'
import type { AnalysisInfo } from '../analysis/analyze.ts'
import { readJson, writeJson } from '../files.ts'
import type { JobContext, JobHandler, JobOutput } from '../handlers.ts'
import type { NativeTools } from '../native-tools.ts'
import { isReadableFile, resultVideoPath } from '../paths.ts'
import type { enginePaths } from '../paths.ts'
import { jumpcutBoundaries, writeCameraCommands } from './camera.ts'
import { resolveBehind } from './behind-layout.ts'
import { faceUnion, frameHeads, resolveLayouts } from './layout.ts'
import type { RenderLayer } from './frame-protocol.ts'
import type { CameraCrop, Rect } from './layout.ts'
import { buildGradeFilters } from './grade.ts'
import { composite } from './composite.ts'
import { collectSoundCues } from './sound-effects.ts'
import { prepareRenderPlan, readPlan, renderInputSchema } from './plans.ts'
import { parsePlan } from './validate-plan.ts'
import { checkGraphicPlan, createGraphicBase } from './graphic-plan.ts'
import { prepareStills } from './stills.ts'
import type { Plan } from '@short-cut/schema'
import type { RenderFonts } from './user-fonts.ts'
import { markDuotoneTitles } from './user-fonts.ts'
import { withLookOpening } from './look-opening.ts'
import { prepareVideoPanels, writePanelCommands } from './video-panels.ts'
import type { OpenEyeWindow } from './eye-stills.ts'

type Paths = ReturnType<typeof enginePaths>
export type RenderDependencies = {
  worker: Parameters<typeof composite>[1]
  catalog: SceneCatalog
  outputDir: string
  sceneDirectory: string
  soundDirectory: string
  openEyeWindow?: OpenEyeWindow
  onLayerFrame?: (job: Job, time: number, layer: RenderLayer, rgba: Buffer) => void
  readFonts?: (plan: Plan) => Promise<{ fonts: RenderFonts; key: string }>
}

export async function checkRenderSource(paths: Paths, projectId: string, input: Record<string, unknown>, catalog: SceneCatalog) {
  const raw = typeof input.planId === 'string' ? (await readPlan(paths, projectId, input.planId)).plan : input.plan
  const plan = parsePlan(raw)
  if (plan.source.kind === 'overseas') await requireRights(paths, projectId)
  checkGraphicPlan(plan, catalog)
  if ((plan.source.kind === 'analysis' || plan.source.kind === 'overseas' && !plan.overseas?.template) && !await isReadableFile(paths.analysisFile(projectId, 'cut.mp4').file)) {
    throw invalidInput('먼저 분석을 끝내 주세요')
  }
  return plan
}

export async function renderMedia(paths: Paths, projectId: string) {
  const analysis = await readJson<AnalysisInfo>(paths.project(projectId).analysisInfo)
  const reframe = analysis?.reframe?.applied && analysis.steps.reframe
  return reframe ? {
    source: paths.artifact(projectId, reframe.jobId, 'reframe.mp4').file,
    trackFile: paths.artifact(projectId, reframe.jobId, 'reframe-track.json'),
    maskFile: paths.jobFile(projectId, reframe.jobId, 'reframe-mask.mkv'),
  } : {
    source: paths.analysisFile(projectId, 'cut.mp4').file,
    trackFile: paths.analysisFile(projectId, 'track.json'),
    maskFile: paths.analysisFile(projectId, 'mask.mkv').file,
  }
}

export async function prepareComposite(
  type: 'render' | 'preview', paths: Paths, tools: NativeTools, dependencies: RenderDependencies, ctx: JobContext<Record<string, unknown>>,
  width?: number,
) {
  const { projectId, id } = ctx.job
  const native = { ...ctx, cwd: ctx.jobDir }
  const proposed = await checkRenderSource(paths, projectId, ctx.input, dependencies.catalog)
  const overseas = proposed.source.kind === 'overseas' && proposed.overseas?.template ? proposed.overseas as OverseasPlan : undefined
  const project = overseas && await readJson<Project>(paths.project(projectId).info)
  if (overseas && !project?.sourcePath) throw invalidInput('프로젝트에 원본 영상이 없습니다.')
  const media = overseas ? { source: paths.source(projectId, project!.sourcePath!), trackFile: paths.analysisFile(projectId, 'track.json'), maskFile: '' }
    : !['analysis', 'overseas'].includes(proposed.source.kind) ? undefined : await renderMedia(paths, projectId)
  let source = media?.source ?? paths.jobFile(projectId, id, 'graphic-base.mp4')
  const video = media && await probeVideo(tools, source, native)
  const narration = overseas ? await readNarrationDurations(tools, overseas, paths.project(projectId).directory, ctx.jobDir, native) : undefined
  const duration = overseas ? expandOverseas(overseas, proposed.source.durationSec, narration!.durations).duration : video?.duration ?? proposed.source.durationSec
  if (overseas && video && Math.abs(video.duration - proposed.source.durationSec) > 1 / video.fps) throw invalidInput('계획의 원본 길이를 확인해 주세요.')
  const [transcript, track, hasMask] = media ? await Promise.all([
    readTranscript(paths, projectId), readJson<Track>(media.trackFile), isReadableFile(media.maskFile),
  ]) : []
  const validated = await prepareRenderPlan(paths, ctx, type, dependencies.catalog, {
    durationSec: duration, transcript: Boolean(transcript), track: !overseas && Boolean(track), mask: !overseas && Boolean(hasMask), narrationDurations: narration?.durations,
  })
  const plan = withLookOpening(validated.plan)
  if (overseas) {
    const prepared = paths.jobFile(projectId, id, 'overseas-base.mp4')
    await prepareOverseasMedia(tools, overseas, proposed.source.durationSec, source, prepared, dependencies.soundDirectory, narration!, native, plan.sfx !== false)
    source = prepared
  }
  const cuts = !overseas && video && plan.jumpcut && plan.jumpcut !== 'none'
    ? jumpcutBoundaries(await readJson<CutList>(paths.analysisFile(projectId, 'cutlist.json')), video.fps)
    : []
  if (plan.source.kind !== 'analysis' && plan.source.kind !== 'overseas') await createGraphicBase(tools, plan.source, source, native)
  const stills = await prepareStills(plan, dependencies.catalog, dependencies.sceneDirectory, source, duration, track, tools, ctx, dependencies.openEyeWindow)
  const panels = await prepareVideoPanels(plan, dependencies.catalog, dependencies.sceneDirectory, ctx.signal)
  return {
    setup: { plan, transcript: overseas ? undefined : transcript, track: overseas ? undefined : track }, stills, source, mask: !overseas && hasMask ? media?.maskFile : undefined, duration, cuts, panels,
    gradeFilters: await buildGradeFilters(plan, dependencies.catalog, dependencies.sceneDirectory, ctx.signal, ctx.jobDir, track, width),
    soundDirectory: dependencies.soundDirectory, importedSoundDirectory: join(dependencies.sceneDirectory, '_sfx', 'reelycut'),
    cues: overseas ? [] : collectSoundCues(plan, dependencies.catalog, duration, transcript),
  }
}

export async function prepareVisualLayout(
  preparation: Awaited<ReturnType<typeof prepareComposite>>,
  dependencies: RenderDependencies, tools: NativeTools, crops: CameraCrop[],
  output: { width: number; height: number; fps: number }, ctx: JobContext<Record<string, unknown>>,
) {
  const { track, transcript } = preparation.setup
  const plan = { ...preparation.setup.plan, items: [...preparation.setup.plan.items] }
  const faces = frameHeads(track, output.fps, preparation.duration, output, crops)
  const headGuards: Record<string, (Rect | null)[]> = preparation.panels
    ? await writePanelCommands(plan, track, crops, output, ctx.jobDir, ctx.signal, faces)
    : Object.create(null)
  for (const item of plan.items) {
    if (item.sceneId === 'ui.glass-widgets') headGuards[item.id] = [faceUnion(faces, item, output.fps) ?? null]
  }
  const { layouts, warnings } = resolveLayouts(plan, dependencies.catalog, transcript, faces, output.fps)
  const headBoxes = plan.items.some(({ layer, behindMask }) => layer === 'behind' && behindMask === 'head')
    ? frameHeads(track, output.fps, preparation.duration, output, crops, 0) : undefined
  const renderPlan = markDuotoneTitles(plan)
  const localFonts = await dependencies.readFonts?.(renderPlan)
  const behind = await resolveBehind(renderPlan, dependencies.catalog, transcript, track, faces, output, preparation.mask,
    crops, tools, dependencies.worker, ctx, layouts, headBoxes, preparation.stills, localFonts?.fonts)
  if (headBoxes) {
    const commands = headBoxes.map((box, index) => {
      const x = box ? Math.round(box.x * output.width) : -2
      const y = box ? Math.round(box.y * output.height) : -2
      const w = box ? Math.max(1, Math.round(box.width * output.width)) : 1
      const h = box ? Math.max(1, Math.round(box.height * output.height)) : 1
      const commands = Object.entries({ x, y, w, h }).map(([key, number]) => `drawbox@head ${key} ${number}`)
      return `${Math.max(0, (index - 0.25) / output.fps).toFixed(6)} ${commands.join(',')};`
    })
    await writeFile(join(ctx.jobDir, 'head-mask.cmd'), commands.join('\n'))
  }
  warnings.push(...behind.warnings)
  await ctx.warn(warnings)
  await writeFile(join(ctx.jobDir, 'layout.json'), JSON.stringify({ layouts, warnings, behind: behind.decisions }))
  return { ...preparation.setup, fontKey: localFonts?.key,
    plan: { ...renderPlan, output, layouts, headGuards, stills: preparation.stills, userFonts: localFonts?.fonts } }
}

export function outputName(value: unknown, video = false) {
  const raw = typeof value === 'string' ? value.trim() : ''
  const name = video ? raw.replace(/\.mp4$/i, '') : raw
  if (!name || /[<>:"/\\|?*]/.test(name) || [...name].some((char) => char.charCodeAt(0) < 32) || /[. ]$/.test(name) ||
      /^(con|prn|aux|nul|com[1-9]|lpt[1-9])(?:\.|$)/i.test(name)) {
    throw invalidInput(video ? '저장할 영상 이름을 확인해 주세요.' : '저장할 카드뉴스 이름을 확인해 주세요.')
  }
  return name
}

async function exportVideo(source: string, directory: string, name: string, signal: AbortSignal) {
  await mkdir(directory, { recursive: true })
  for (let index = 1; ; index++) {
    signal.throwIfAborted()
    const destination = resultVideoPath(directory, name, index)
    try {
      await copyFile(source, destination, constants.COPYFILE_EXCL)
      return destination
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== 'EEXIST') throw error
    }
  }
}

export async function fileArtifact(path: string, kind: Artifact['kind'], label: string): Promise<Artifact> {
  return { kind, path, label, bytes: (await stat(path)).size }
}

export function renderHandler(paths: Paths, tools: NativeTools, dependencies: RenderDependencies): JobHandler {
  return {
    type: 'render', lane: 'render', inputSchema: renderInputSchema,
    async preflight(input, project) {
      const plan = await checkRenderSource(paths, project.id, input, dependencies.catalog)
      outputName(input.outputName, true)
      return renderLane(plan)
    },
    async run(ctx) {
      const { projectId, id } = ctx.job
      let captions: string[] | undefined
      const timings: Record<string, number> = {}
      let phase = performance.now()
      ctx.progress('validate', 0, '계획을 확인하는 중입니다.')
      const preparation = await prepareComposite('render', paths, tools, dependencies, ctx)
      const [encoder] = await availableH264Encoders(tools, { ...ctx, cwd: ctx.jobDir })
      const fps = preparation.setup.plan.output.fps
      const count = Math.ceil(preparation.duration * fps - 1e-7)
      const crops = await writeCameraCommands(preparation.setup.plan, dependencies.catalog, dependencies.sceneDirectory,
        preparation.setup.track, { ...preparation.setup.plan.output, fps }, preparation.duration,
        paths.jobFile(projectId, id, 'camera.cmd'), ctx.signal, preparation.cuts)
      const setup = await prepareVisualLayout(preparation, dependencies, tools, crops, { ...preparation.setup.plan.output, fps }, ctx)
      const final = paths.artifact(projectId, id, 'final.mp4').file
      const poster = paths.artifact(projectId, id, 'poster.jpg').file
      const plan = paths.artifact(projectId, id, 'plan.json')
      timings.validate = (performance.now() - phase) / 1000
      phase = performance.now()
      ctx.progress('load', 2, '장면을 준비하는 중입니다.')
      await composite(tools, dependencies.worker, ctx, {
        ...preparation, setup, count, fps, crops, encoder, output: final, poster,
        filterFile: paths.jobFile(projectId, id, 'composite.filter'),
      }, () => {
        timings.load = (performance.now() - phase) / 1000
        phase = performance.now()
        ctx.progress('frames', 5, '영상과 장면을 합치는 중입니다.')
      }, ({ frame, layer, rgba }) => {
        dependencies.onLayerFrame?.(ctx.job, frame / fps, layer, rgba)
        ctx.progress('frames', 5 + 90 * (frame + 1) / count, '영상과 장면을 합치는 중입니다.')
      })
      const whatifChecks = await finishWhatifAudio(tools, ctx, final, preparation.setup.plan)
      timings.frames = (performance.now() - phase) / 1000
      phase = performance.now()
      ctx.progress('finalize', 95, '완성 영상을 보관하는 중입니다.')
      await writeJson(plan, { ...preparation.setup.plan, items: setup.plan.items })
      let exportPath: string | undefined
      try {
        exportPath = await exportVideo(final, preparation.setup.plan.source.kind === 'whatif' ? join(dependencies.outputDir, outputName(ctx.input.outputName, true)) : dependencies.outputDir, outputName(ctx.input.outputName, true), ctx.signal)
      } catch {
        ctx.signal.throwIfAborted()
        await ctx.warn(['결과 폴더에 영상을 복사하지 못했습니다. 완성 영상은 작업 폴더에 남겼습니다.'])
      }
      const artifacts = await Promise.all([
        fileArtifact(final, 'video', '완성 영상'), fileArtifact(poster, 'image', '표지'), fileArtifact(plan.file, 'json', '사용한 계획'),
      ])
      if (preparation.setup.plan.whatif) {
        const caption = paths.artifact(projectId, id, 'captions.txt').file
        const captionCache = join(paths.project(projectId).directory, 'whatif-captions.json')
        const saved = await readJson<{ story: unknown; captions: string[] }>({ file: captionCache, temp: `${captionCache}.part` })
        captions = saved && JSON.stringify(saved.story) === JSON.stringify(preparation.setup.plan.whatif) ? saved.captions : whatifCaptions(preparation.setup.plan.whatif)
        await writeFile(caption, captions.join('\n\n——\n\n'))
        artifacts.push(await fileArtifact(caption, 'text', '올릴 글 후보 3개'))
        if (exportPath) await copyFile(caption, join(dependencies.outputDir, outputName(ctx.input.outputName, true), 'captions.txt'))
      }
      timings.finalize = (performance.now() - phase) / 1000
      return { artifacts, captions, timings, exportPath, whatifChecks, fontKey: setup.fontKey } satisfies JobOutput
    },
  }
}
