import { createHash } from 'node:crypto'
import { createReadStream } from 'node:fs'
import { copyFile, mkdir, readFile, rename, rm, stat, writeFile } from 'node:fs/promises'
import type { Artifact, CutList, Project, Transcript } from '@short-cut/schema'
import { ApiError, invalidInput } from '../errors.ts'
import { readJson, writeJson } from '../files.ts'
import type { JobContext, JobHandler } from '../handlers.ts'
import type { NativeTools } from '../native-tools.ts'
import { isAsciiPath, isReadableFile } from '../paths.ts'
import type { WhisperModel } from '../paths.ts'
import type { Store } from '../store.ts'
import { detectSilences, extractAudio } from './audio.ts'
import type { Span } from './audio.ts'
import { analysisParams, cutParamSchema } from './cut-params.ts'
import { applyCuts, remapTranscript } from './cut-video.ts'
import { liftCaptionEdits } from './transcript-edits.ts'
import { trackVideo } from './track-video.ts'
import type { OpenTrackingWindow } from './track-video.ts'
import { transcribeAudio } from './transcribe.ts'
import { fullCutList, planCutResult, validPartition, wholeSourceMessage } from './plan-cuts.ts'
import type { CutParams } from './cut-params.ts'
import cutlistSchema from '../../../../../../packages/schema/cutlist.schema.json' with { type: 'json' }
import { ajv } from '../validation.ts'

const validateCutList = ajv.compile<CutList>(cutlistSchema)

const order = ['audio', 'silences', 'transcribe', 'plan_cuts', 'apply_cuts', 'track'] as const
type Step = typeof order[number]
type AnalyzeInput = {
  steps?: Step[]
  model?: 'small' | 'medium'
  cut?: { enabled?: boolean; params?: Partial<CutParams> }
  cutListOverride?: CutList | null
  discardEditedTranscript?: boolean
}
type AnalysisInfo = {
  schemaVersion: 1
  steps: Partial<Record<Step, { jobId: string; finishedAt: string; inputsHash: string }>>
}

const inputSchema = {
  type: 'object', additionalProperties: false,
  properties: {
    steps: { type: 'array', items: { enum: order }, uniqueItems: true },
    model: { enum: ['small', 'medium'] },
    cut: {
      type: 'object', additionalProperties: false,
      properties: { enabled: { type: 'boolean' }, params: cutParamSchema },
    },
    cutListOverride: { type: ['object', 'null'] },
    discardEditedTranscript: { type: 'boolean' },
  },
}

const implemented = ['audio', 'silences', 'transcribe', 'plan_cuts', 'apply_cuts', 'track'] as const
type Available = typeof implemented[number]
const files = { audio: 'audio.wav', silences: 'silences.json', transcribe: 'transcript.source.json', plan_cuts: 'cutlist.json', apply_cuts: 'cut.mp4', track: 'track.json' }
const weights = { audio: 5, silences: 5, transcribe: 45, plan_cuts: 1, apply_cuts: 20, track: 24 }
const messages = { audio: '오디오를 추출하는 중입니다.', silences: '무음 구간을 찾는 중입니다.', transcribe: '음성을 받아쓰는 중입니다.', plan_cuts: '자를 구간을 고르는 중입니다.', apply_cuts: '컷편집 영상을 만드는 중입니다.', track: '얼굴과 사람 영역을 추적하는 중입니다.' }

async function hashInputs(file: string, signal: AbortSignal, options?: unknown) {
  const hash = createHash('sha256')
  if (options !== undefined) hash.update(JSON.stringify(options)).update('\0')
  for await (const block of createReadStream(file, { signal })) hash.update(block)
  return hash.digest('hex')
}

async function promote(outputs: { source: string; target: { file: string; temp: string } }[], signal: AbortSignal) {
  try {
    for (const { source, target } of outputs) {
      signal.throwIfAborted()
      await copyFile(source, target.temp)
    }
    signal.throwIfAborted()
    // 단계에 속한 파일은 모두 준비한 뒤 게시한다. 게시가 시작되면 끝까지 마친다.
    for (const { target } of outputs) await rename(target.temp, target.file)
  } finally {
    await Promise.all(outputs.map(({ target }) => rm(target.temp, { force: true })))
  }
}

export function analyzeHandler(store: Store, tools: NativeTools, modelFile: (model: WhisperModel) => string, openTrackingWindow?: OpenTrackingWindow): JobHandler<AnalyzeInput> {
  const { paths } = store
  const available = implemented.filter((step) => step !== 'track' || openTrackingWindow)
  function steps(input: AnalyzeInput): Available[] {
    return available.filter((step) => !input.steps || input.steps.includes(step))
  }

  function sourceFile(project: Project) {
    return project.sourcePath && paths.source(project.id, project.sourcePath)
  }

  return {
    type: 'analyze',
    lane: 'analysis',
    inputSchema,
    async preflight(input, project) {
      const unavailable = input.steps?.find((step) => !available.some((supported) => supported === step))
      if (unavailable) throw invalidInput(`${unavailable} 단계를 아직 실행할 수 없습니다.`)
      if (!isAsciiPath(paths.project(project.id).directory)) {
        throw invalidInput('분석을 실행하려면 ASCII 작업 경로를 사용해 주세요.')
      }
      const selected = steps(input)
      if (selected.includes('transcribe') && !input.discardEditedTranscript &&
          await isReadableFile(paths.analysisFile(project.id, 'transcript.edited.json').file)) {
        throw new ApiError(409, 'transcript_confirmation', '받아쓰기 전에 고친 자막을 지워도 되는지 확인해 주세요.')
      }
      if (input.cutListOverride && (!validateCutList(input.cutListOverride) || !validPartition(input.cutListOverride))) {
        throw invalidInput('컷 목록이 원본 전체를 겹침 없이 덮고 남는 구간이 있는지 확인해 주세요.')
      }
      if (!await isReadableFile(sourceFile(project))) throw invalidInput('프로젝트에 원본 영상이 없습니다.')
      if ((selected.includes('silences') || selected.includes('transcribe')) && !selected.includes('audio') &&
          !await isReadableFile(paths.analysisFile(project.id, files.audio).file)) {
        throw invalidInput('분석에 필요한 오디오를 먼저 추출해 주세요.')
      }
      if (selected.includes('transcribe') && !selected.includes('silences') &&
          !await isReadableFile(paths.analysisFile(project.id, files.silences).file)) {
        throw invalidInput('받아쓰기에 필요한 무음 구간을 먼저 분석해 주세요.')
      }
      if (selected.includes('plan_cuts') && !input.cutListOverride) {
        if (!selected.includes('transcribe') && !await isReadableFile(paths.analysisFile(project.id, files.transcribe).file)) {
          throw invalidInput('plan_cuts 단계에 필요한 원본 대본을 먼저 만들어 주세요.')
        }
        if (input.cut?.enabled !== false && !selected.includes('silences') &&
            !await isReadableFile(paths.analysisFile(project.id, files.silences).file)) {
          throw invalidInput('plan_cuts 단계에 필요한 무음 구간을 먼저 분석해 주세요.')
        }
      }
      if (selected.includes('apply_cuts')) {
        if (!selected.includes('transcribe')) {
          const transcriptFile = paths.analysisFile(project.id, files.transcribe).file
          if (!await isReadableFile(transcriptFile)) throw invalidInput('apply_cuts 단계에 필요한 원본 대본을 먼저 만들어 주세요.')
          if (input.cutListOverride) {
            const transcript: Transcript = JSON.parse(await readFile(transcriptFile, 'utf8'))
            if (Math.abs(input.cutListOverride.sourceDurationSec - transcript.durationSec) > 1e-6) {
              throw invalidInput('apply_cuts 단계의 수동 컷 목록 길이가 원본 대본과 다릅니다.')
            }
          }
        }
        if (!input.cutListOverride && input.cut?.enabled !== false && !selected.includes('plan_cuts') &&
            !await isReadableFile(paths.analysisFile(project.id, files.plan_cuts).file)) {
          throw invalidInput('apply_cuts 단계에 필요한 컷 목록을 먼저 만들어 주세요.')
        }
      }
      if (selected.includes('track') && !selected.includes('apply_cuts') &&
          !await isReadableFile(paths.analysisFile(project.id, files.apply_cuts).file)) {
        throw invalidInput('track 단계에 필요한 컷편집 영상을 먼저 만들어 주세요.')
      }
    },

    async run(ctx: JobContext<AnalyzeInput>) {
      const { id: jobId, projectId } = ctx.job
      const project = paths.project(projectId)
      const oldCuts = await readJson<CutList>(paths.analysisFile(projectId, 'cutlist.json'))
      const source = sourceFile(store.getProject(projectId))
      if (!source) throw invalidInput('프로젝트에 원본 영상이 없습니다.')
      await mkdir(project.analysis, { recursive: true })
      const metadata: AnalysisInfo = await readJson<AnalysisInfo>(project.analysisInfo) ?? { schemaVersion: 1, steps: {} }
      const selected = steps(ctx.input)
      const total = selected.reduce((sum, step) => sum + weights[step], 0)
      const nativeCtx = { signal: ctx.signal, log: ctx.log, trackChild: ctx.trackChild, cwd: ctx.jobDir }
      const audio = paths.analysisFile(projectId, files.audio).file
      const silenceFile = paths.analysisFile(projectId, files.silences).file
      const artifacts = new Map<string, Artifact>()
      const addArtifact = async (name: string, kind: Artifact['kind'], label: string) => {
        const path = paths.analysisFile(projectId, name).file
        artifacts.set(name, { kind, path, label, bytes: (await stat(path)).size })
      }
      const timings: Record<string, number> = {}
      let done = 0
      let completionMessage: string | undefined

      for (const step of selected) {
        const started = performance.now()
        ctx.signal.throwIfAborted()
        ctx.progress(step, done / total * 100, messages[step])
        const name = files[step]
        const staged = paths.jobFile(projectId, jobId, name)
        const outputs = [{ source: staged, target: paths.analysisFile(projectId, name) }]
        const stage = (file: string) => {
          const source = paths.jobFile(projectId, jobId, file)
          outputs.push({ source, target: paths.analysisFile(projectId, file) })
          return source
        }
        let inputsHash: string
        if (step === 'audio') {
          inputsHash = await hashInputs(source, ctx.signal)
          await extractAudio(tools, source, staged, nativeCtx)
        } else if (step === 'silences') {
          const { silenceDb, silenceMinSec } = analysisParams
          inputsHash = await hashInputs(audio, ctx.signal, { silenceDb, silenceMinSec })
          const silences = await detectSilences(tools, audio, nativeCtx)
          await writeFile(staged, JSON.stringify(silences))
        } else if (step === 'transcribe') {
          const model = ctx.input.model ?? 'medium'
          const silences: Span[] = JSON.parse(await readFile(silenceFile, 'utf8'))
          inputsHash = await hashInputs(audio, ctx.signal, { model, silences, ...analysisParams })
          const transcript = await transcribeAudio(tools, paths, ctx, audio, silences, model, modelFile(model), staged,
            (fraction) => ctx.progress(step, (done + fraction * weights[step]) / total * 100, messages[step]))
          if (!transcript.segments.length) completionMessage = '말소리를 찾지 못했어요'
        } else if (step === 'plan_cuts') {
          const override = ctx.input.cutListOverride
          const transcriptFile = paths.analysisFile(projectId, files.transcribe).file
          const settings = ctx.input.cut
          let cutlist: CutList
          if (override) {
            cutlist = override
            inputsHash = createHash('sha256').update(JSON.stringify(override)).digest('hex')
          } else {
            const transcript: Transcript = JSON.parse(await readFile(transcriptFile, 'utf8'))
            const silences: Span[] = settings?.enabled === false ? [] : JSON.parse(await readFile(silenceFile, 'utf8'))
            inputsHash = await hashInputs(transcriptFile, ctx.signal, { settings, silences })
            if (settings?.enabled === false) {
              cutlist = fullCutList(transcript.durationSec)
            } else {
              const plan = planCutResult(transcript, silences, settings?.params)
              cutlist = plan.cutlist
              if (plan.keptWholeSource) completionMessage = wholeSourceMessage
              else if (!transcript.segments.some((segment) => segment.words.length)) completionMessage = '말소리를 찾지 못했어요'
            }
          }
          await writeFile(staged, JSON.stringify(cutlist))
        } else if (step === 'apply_cuts') {
          const transcriptFile = paths.analysisFile(projectId, files.transcribe).file
          const transcript: Transcript = JSON.parse(await readFile(transcriptFile, 'utf8'))
          const settings = ctx.input.cut
          const override = ctx.input.cutListOverride
          const cutlist: CutList = override ?? (settings?.enabled === false ? fullCutList(transcript.durationSec) :
            JSON.parse(await readFile(paths.analysisFile(projectId, files.plan_cuts).file, 'utf8')))
          if (!validateCutList(cutlist) || !validPartition(cutlist) || (override &&
              Math.abs(cutlist.sourceDurationSec - transcript.durationSec) > 1e-6)) {
            throw invalidInput('apply_cuts 단계의 컷 목록이 원본 시간과 일치하지 않습니다.')
          }
          inputsHash = await hashInputs(source, ctx.signal, { transcript, cutlist })
          const filterFile = paths.jobFile(projectId, jobId, 'cut-filter.txt')
          await applyCuts(tools, source, staged, filterFile, cutlist, nativeCtx)
          const edited = await readJson<Transcript>(paths.analysisFile(projectId, 'transcript.edited.json'))
          if (edited) {
            const [before, original] = await Promise.all([
              oldCuts,
              readJson<Transcript>(paths.analysisFile(projectId, 'transcript.json')),
            ])
            if (before && original) {
              const editedSource = liftCaptionEdits(transcript, original, edited, before)
              await writeFile(stage('transcript.edited.json'), JSON.stringify(remapTranscript(editedSource, cutlist)))
            }
          }
          const remappedName = 'transcript.json'
          const remapped = stage(remappedName)
          await writeFile(remapped, JSON.stringify(remapTranscript(transcript, cutlist)))
          if (override || settings?.enabled === false) {
            await writeFile(stage(files.plan_cuts), JSON.stringify(cutlist))
          }
        } else {
          if (!openTrackingWindow) throw invalidInput('track 단계를 아직 실행할 수 없습니다.')
          const cut = paths.analysisFile(projectId, files.apply_cuts).file
          const maskName = 'mask.mkv'
          const mask = stage(maskName)
          inputsHash = await hashInputs(cut, ctx.signal)
          const stats = await trackVideo(tools, openTrackingWindow, cut, staged, mask, nativeCtx,
            (fraction) => ctx.progress(step, (done + fraction * weights[step]) / total * 100, messages[step]))
          ctx.log.info(`tracker_${stats.delegate.toLowerCase()}_external_attempted_${stats.attempted}_blocked_${stats.blocked}`)
          ctx.log.info(`tracker_inferred_frames_${stats.inferredFrames}_output_frames_${stats.frames}`)
          timings.track_inference = stats.inferenceMs / 1000
          timings.track_transfer = (stats.copyMs + stats.messageMs) / 1000
        }
        await promote(outputs, ctx.signal)
        if (step === 'transcribe' && ctx.input.discardEditedTranscript) {
          await rm(paths.analysisFile(projectId, 'transcript.edited.json').file, { force: true })
        }
        if (step === 'plan_cuts') await addArtifact(name, 'json', '컷 목록')
        if (step === 'apply_cuts') {
          await addArtifact(name, 'video', '컷편집 영상')
          await addArtifact('transcript.json', 'json', '대본')
          await addArtifact(files.plan_cuts, 'json', '컷 목록')
        }
        if (metadata.steps[step]?.inputsHash !== inputsHash) {
          for (const next of order.slice(order.indexOf(step) + 1)) delete metadata.steps[next]
        }
        metadata.steps[step] = { jobId, finishedAt: new Date().toISOString(), inputsHash }
        await writeJson(project.analysisInfo, metadata)
        timings[step] = (performance.now() - started) / 1000
        done += weights[step]
      }
      return { artifacts: [...artifacts.values()], completionMessage, timings }
    },
  }
}
