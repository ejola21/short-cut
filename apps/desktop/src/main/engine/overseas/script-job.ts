import { join } from 'node:path'
import type { OverseasScript, Transcript } from '@short-cut/schema'
import type { Span } from '../analysis/audio.ts'
import type { AnalysisInfo } from '../analysis/analyze.ts'
import type { ProviderConfiguration } from '../compose/compose-job.ts'
import { selectWhatifProvider } from '../compose/whatif-job.ts'
import { providerTokenLimit } from '../compose/providers.ts'
import type { ProviderContext, Usage } from '../compose/providers.ts'
import { invalidInput } from '../errors.ts'
import { readJson, writeJson } from '../files.ts'
import type { JobHandler } from '../handlers.ts'
import type { enginePaths } from '../paths.ts'
import { fileArtifact } from '../render/render-job.ts'
import { requireRights } from './rights.ts'
import { checkScript, checkSource, scriptByRules, scriptInputSchema, scriptPrompt } from './script.ts'
import type { ScriptInput } from './script.ts'

type Paths = ReturnType<typeof enginePaths>
async function readSource(paths: Paths, projectId: string) {
  const transcript = await readJson<Transcript>(paths.analysisFile(projectId, 'transcript.source.json'))
  const info = await readJson<AnalysisInfo>(paths.project(projectId).analysisInfo)
  const silences = info?.silences ?? await readJson<Span[]>(paths.analysisFile(projectId, 'silences.json'))
  checkSource(transcript, silences)
  return { transcript, silences: silences! }
}

export async function generateOverseasScript(transcript: Transcript, silences: Span[], input: ScriptInput,
  config: ProviderConfiguration | undefined, context: ProviderContext,
  progress: (stage: string, percent: number, message: string) => void = () => {}) {
  checkSource(transcript, silences)
  const started = performance.now()
  const { selected, model } = await selectWhatifProvider(input.provider === 'rules' ? undefined : config, context)
  const signal = AbortSignal.any([context.signal, AbortSignal.timeout(Math.max(1, Math.floor(175_000 - (performance.now() - started))))])
  let script: OverseasScript | undefined
  let attempts = 0
  let usage: Usage | undefined
  const errors: string[] = []
  while (selected && attempts < 2 && !script && !signal.aborted) {
    attempts++
    progress('script', 20 + attempts * 25, attempts === 1 ? '원어 대사를 번역하고 꾸밈을 고르고 있어요.' : '대본에서 맞지 않는 부분을 고치고 있어요.')
    let text: string
    try {
      const response = await selected.complete({ ...scriptPrompt(transcript, silences, input, errors), tier: 'fast', maxOutputTokens: providerTokenLimit }, { ...context, signal })
      text = response.text
      if (response.usage) usage = { input: (usage?.input ?? 0) + response.usage.input, output: (usage?.output ?? 0) + response.usage.output }
    } catch {
      context.signal.throwIfAborted()
      errors.push('응답을 받지 못했어요. JSON 객체 하나로 다시 보내 주세요.')
      continue
    }
    let raw: unknown
    try { raw = JSON.parse(text) } catch { errors.push('설명이나 코드 표시 없이 완전한 JSON 객체 하나만 보내 주세요.'); continue }
    try { script = checkScript(raw, transcript, silences, input) } catch (error) {
      // Only local messages enter the retry prompt; provider text and errors are never echoed.
      errors.push(error instanceof Error ? error.message : '대본표 형식을 확인해 주세요.')
    }
  }
  context.signal.throwIfAborted()
  const fallback = !script
  script ??= checkScript(scriptByRules(transcript), transcript, silences, input, true)
  return { script, warnings: fallback ? ['translation_missing'] : [], log: {
    provider: selected?.id ?? 'rules', model, attempts, usage, fallback, elapsedMs: Math.round(performance.now() - started),
  } }
}

export function overseasScriptHandler(paths: Paths, config?: ProviderConfiguration): JobHandler<ScriptInput> {
  return { type: 'overseas-script', lane: 'ai', inputSchema: scriptInputSchema,
    async preflight(_input, project) {
      if (project.kind !== 'reel') throw invalidInput('릴스 프로젝트에서 해외 대본을 만들어 주세요.')
      await requireRights(paths, project.id)
      await readSource(paths, project.id)
    },
    async run(ctx) {
      const id = ctx.job.projectId
      await requireRights(paths, id)
      const { transcript, silences } = await readSource(paths, id)
      const result = await generateOverseasScript(transcript, silences, ctx.input, config, ctx, ctx.progress)
      ctx.signal.throwIfAborted()
      await requireRights(paths, id)
      ctx.progress('save', 90, '대본표와 꾸밈 추천을 저장하고 있어요.')
      const file = paths.jobFile(id, ctx.job.id, 'overseas-script.json')
      const log = paths.jobFile(id, ctx.job.id, 'overseas-script-log.json')
      await writeJson({ file, temp: `${file}.part` }, result.script, ctx.signal)
      await writeJson({ file: log, temp: `${log}.part` }, result.log, ctx.signal)
      const latest = join(paths.project(id).directory, 'overseas-script.json')
      await writeJson({ file: latest, temp: `${latest}.part` }, result.script, ctx.signal)
      await ctx.warn(result.warnings)
      return { overseasScript: result.script, artifacts: [await fileArtifact(file, 'json', '대본표와 꾸밈 추천'), await fileArtifact(log, 'json', '대본 생성 기록')] }
    },
  }
}
