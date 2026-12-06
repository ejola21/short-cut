import { createHash } from 'node:crypto'
import { createReadStream } from 'node:fs'
import { copyFile, mkdir, readFile, rename, rm, writeFile } from 'node:fs/promises'
import type { Project } from '@short-cut/schema'
import { invalidInput } from '../errors.ts'
import { readJson, writeJson } from '../files.ts'
import type { JobContext, JobHandler } from '../handlers.ts'
import type { NativeTools } from '../native-tools.ts'
import { isAsciiPath, isReadableFile } from '../paths.ts'
import type { WhisperModel } from '../paths.ts'
import type { Store } from '../store.ts'
import { detectSilences, extractAudio } from './audio.ts'
import type { Span } from './audio.ts'
import { analysisParams } from './cut-params.ts'
import { transcribeAudio } from './transcribe.ts'

const order = ['audio', 'silences', 'transcribe', 'plan_cuts', 'apply_cuts', 'track'] as const
type Step = typeof order[number]
type AnalyzeInput = {
  steps?: Step[]
  model?: 'small' | 'medium'
  cut?: { enabled?: boolean; params?: Record<string, unknown> }
  cutListOverride?: Record<string, unknown> | null
}
type AnalysisInfo = {
  schemaVersion: 1
  steps: Partial<Record<Step, { jobId: string; finishedAt: string; inputsHash: string }>>
}

const spanProperties = { start: { type: 'number', minimum: 0 }, end: { type: 'number', minimum: 0 } }
const inputSchema = {
  type: 'object',
  additionalProperties: false,
  properties: {
    steps: { type: 'array', items: { enum: order }, uniqueItems: true },
    model: { enum: ['small', 'medium'] },
    cut: {
      type: 'object', additionalProperties: false,
      properties: { enabled: { type: 'boolean' }, params: { type: 'object' } },
    },
    cutListOverride: {
      anyOf: [
        { type: 'null' },
        {
          type: 'object', additionalProperties: false,
          required: ['schemaVersion', 'sourceDurationSec', 'keeps', 'cuts', 'params', 'outputDurationSec'],
          properties: {
            schemaVersion: { const: 1 },
            sourceDurationSec: { type: 'number', minimum: 0 },
            outputDurationSec: { type: 'number', minimum: 0 },
            params: { type: 'object' },
            keeps: {
              type: 'array',
              items: { type: 'object', required: ['start', 'end'], additionalProperties: false, properties: spanProperties },
            },
            cuts: {
              type: 'array',
              items: {
                type: 'object', required: ['start', 'end', 'reason', 'detail'], additionalProperties: false,
                properties: {
                  ...spanProperties, reason: { enum: ['retake', 'filler', 'silence', 'lead_trail', 'manual'] },
                  detail: { type: 'string' },
                },
              },
            },
          },
        },
      ],
    },
  },
}

const available = ['audio', 'silences', 'transcribe'] as const
type Available = typeof available[number]
const files = { audio: 'audio.wav', silences: 'silences.json', transcribe: 'transcript.source.json' }
const weights = { audio: 5, silences: 5, transcribe: 45 }
const messages = { audio: '오디오를 추출하는 중입니다.', silences: '무음 구간을 찾는 중입니다.', transcribe: '한국어 음성을 받아쓰는 중입니다.' }

async function hashInputs(file: string, signal: AbortSignal, options?: unknown) {
  const hash = createHash('sha256')
  if (options !== undefined) hash.update(JSON.stringify(options)).update('\0')
  for await (const block of createReadStream(file, { signal })) hash.update(block)
  return hash.digest('hex')
}

async function promote(source: string, target: { file: string; temp: string }, signal: AbortSignal) {
  try {
    signal.throwIfAborted()
    await copyFile(source, target.temp)
    signal.throwIfAborted()
    await rename(target.temp, target.file)
  } finally {
    await rm(target.temp, { force: true })
  }
}

export function analyzeHandler(store: Store, tools: NativeTools, modelFile: (model: WhisperModel) => string): JobHandler<AnalyzeInput> {
  const { paths } = store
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
      if (!await isReadableFile(sourceFile(project))) throw invalidInput('프로젝트에 원본 영상이 없습니다.')
      if ((selected.includes('silences') || selected.includes('transcribe')) && !selected.includes('audio') &&
          !await isReadableFile(paths.analysisFile(project.id, files.audio).file)) {
        throw invalidInput('분석에 필요한 오디오를 먼저 추출해 주세요.')
      }
      if (selected.includes('transcribe') && !selected.includes('silences') &&
          !await isReadableFile(paths.analysisFile(project.id, files.silences).file)) {
        throw invalidInput('받아쓰기에 필요한 무음 구간을 먼저 분석해 주세요.')
      }
    },

    async run(ctx: JobContext<AnalyzeInput>) {
      const { id: jobId, projectId } = ctx.job
      const project = paths.project(projectId)
      const source = sourceFile(store.getProject(projectId))
      if (!source) throw invalidInput('프로젝트에 원본 영상이 없습니다.')
      await mkdir(project.analysis, { recursive: true })
      const metadata: AnalysisInfo = await readJson<AnalysisInfo>(project.analysisInfo) ?? { schemaVersion: 1, steps: {} }
      const selected = steps(ctx.input)
      const total = selected.reduce((sum, step) => sum + weights[step], 0)
      const nativeCtx = { signal: ctx.signal, log: ctx.log, trackChild: ctx.trackChild, cwd: ctx.jobDir }
      const audio = paths.analysisFile(projectId, files.audio).file
      const silenceFile = paths.analysisFile(projectId, files.silences).file
      let done = 0
      let completionMessage: string | undefined

      for (const step of selected) {
        ctx.signal.throwIfAborted()
        ctx.progress(step, done / total * 100, messages[step])
        const name = files[step]
        const staged = paths.jobFile(projectId, jobId, name)
        let inputsHash: string
        if (step === 'audio') {
          inputsHash = await hashInputs(source, ctx.signal)
          await extractAudio(tools, source, staged, nativeCtx)
        } else if (step === 'silences') {
          const { silenceDb, silenceMinSec } = analysisParams
          inputsHash = await hashInputs(audio, ctx.signal, { silenceDb, silenceMinSec })
          const silences = await detectSilences(tools, audio, nativeCtx)
          await writeFile(staged, JSON.stringify(silences))
        } else {
          const model = ctx.input.model ?? 'small'
          const silences: Span[] = JSON.parse(await readFile(silenceFile, 'utf8'))
          inputsHash = await hashInputs(audio, ctx.signal, { model, silences, ...analysisParams })
          const transcript = await transcribeAudio(tools, paths, ctx, audio, silences, model, modelFile(model), staged,
            (fraction) => ctx.progress(step, (done + fraction * weights[step]) / total * 100, messages[step]))
          if (!transcript.segments.length) completionMessage = '말소리를 찾지 못했어요'
        }
        await promote(staged, paths.analysisFile(projectId, name), ctx.signal)
        if (metadata.steps[step]?.inputsHash !== inputsHash) {
          for (const next of order.slice(order.indexOf(step) + 1)) delete metadata.steps[next]
        }
        metadata.steps[step] = { jobId, finishedAt: new Date().toISOString(), inputsHash }
        await writeJson(project.analysisInfo, metadata)
        done += weights[step]
      }
      return { artifacts: [], completionMessage }
    },
  }
}
