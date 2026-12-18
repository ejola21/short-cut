import { join } from 'node:path'
import { generateWhatifCaptions } from './whatif-captions.ts'
import { performance } from 'node:perf_hooks'
import type { SceneCatalog, WhatifStoryInput } from '@short-cut/schema'
import { invalidInput } from '../errors.ts'
import { writeJson } from '../files.ts'
import type { JobHandler } from '../handlers.ts'
import type { enginePaths } from '../paths.ts'
import { savePlan } from '../render/plans.ts'
import { fileArtifact } from '../render/render-job.ts'
import type { ProviderConfiguration } from './compose-job.ts'
import type { ComposeProvider, ProviderContext, Usage } from './providers.ts'
import { providerTokenLimit } from './providers.ts'
import { expandWhatif, validateWhatif, whatifByRules, whatifInputSchema, whatifPrompt, whatifSets } from './whatif.ts'

export async function selectWhatifProvider(config: ProviderConfiguration | undefined, context: ProviderContext) {
  const available = new Map(config?.providers.map((provider) => [provider.id, provider]))
  const discovery = AbortSignal.any([context.signal, AbortSignal.timeout(12_000)])
  let selected: ComposeProvider | undefined
  let model: string | undefined
  for (const id of config?.priority ?? []) {
    const candidate = available.get(id)
    const name = config?.model(id, 'fast')
    if (!candidate || !name || !/^[a-z0-9][a-z0-9._:/-]{0,127}$/iu.test(name) || discovery.aborted) continue
    try {
      if (!(await candidate.detect(discovery, context.trackChild)).available) continue
      selected = candidate
      model = name
      break
    } catch { context.signal.throwIfAborted() }
  }
  context.signal.throwIfAborted()
  return { selected, model }
}

// Uses the same configured providers, discovery deadline, retry budget and AI lane as compose.
export async function generateWhatif(input: WhatifStoryInput, catalog: SceneCatalog, config: ProviderConfiguration | undefined,
  context: ProviderContext, progress: (stage: string, percent: number, message: string) => void = () => {}) {
  const started = performance.now()
  const { selected, model } = await selectWhatifProvider(input.provider === 'rules' ? undefined : config, context)
  let story: ReturnType<typeof validateWhatif> | undefined
  let attempts = 0
  let usage: Usage | undefined
  const errors: string[] = []
  if (selected) {
    const signal = AbortSignal.any([context.signal, AbortSignal.timeout(Math.max(1, Math.floor(175_000 - (performance.now() - started))))])
    while (attempts < 2 && !story && !signal.aborted) {
      attempts++
      progress('story', 20 + attempts * 20, attempts === 1 ? '이야기를 만들고 있어요.' : '이야기에서 맞지 않는 부분을 고치고 있어요.')
      const prompt = whatifPrompt(input, catalog, errors)
      let text: string
      try {
        const response = await selected.complete({ ...prompt, tier: 'fast', maxOutputTokens: providerTokenLimit }, { ...context, signal })
        text = response.text
        if (response.usage) usage = { input: (usage?.input ?? 0) + response.usage.input, output: (usage?.output ?? 0) + response.usage.output }
      } catch {
        context.signal.throwIfAborted()
        errors.push('응답을 받지 못했어요. JSON 객체 하나로 다시 보내 주세요.')
        continue
      }
      let raw: unknown
      try { raw = JSON.parse(text) } catch { errors.push('설명이나 코드 표시 없이 완전한 JSON 객체 하나만 보내 주세요.'); continue }
      try { story = validateWhatif(raw, catalog, input.seconds, input) } catch (error) {
        // Only local validation messages enter the retry prompt; never echo provider text/errors.
        errors.push(error instanceof Error ? error.message : '이야기 형식을 확인해 주세요.')
      }
    }
  }
  context.signal.throwIfAborted()
  const fallback = !story
  story ??= validateWhatif(whatifByRules(input), catalog, input.seconds, input)
  return { story, plan: expandWhatif(story, input.seconds), log: {
    provider: selected?.id ?? 'rules', model, attempts, usage, fallback, elapsedMs: Math.round(performance.now() - started),
  }, warnings: fallback ? ['AI 이야기를 사용할 수 없어 기본 이야기로 만들었어요.'] : [] }
}

export function whatifStoryHandler(paths: ReturnType<typeof enginePaths>, catalog: SceneCatalog, config?: ProviderConfiguration): JobHandler {
  return {
    type: 'whatif-story', lane: 'ai', inputSchema: whatifInputSchema,
    async preflight(raw, project) {
      const input = raw as unknown as WhatifStoryInput
      if (typeof input.counter === 'object' && input.counter.start === input.counter.end) throw invalidInput('숫자판의 시작과 끝은 다르게 넣어 주세요.')
      if (project.kind !== 'reel') throw invalidInput('릴스 프로젝트에서 이야기를 만들어 주세요.')
      if (!whatifSets(catalog).some(({ id }) => id === input.firstSet)) throw invalidInput('첫 장소를 목록에서 골라 주세요.')
    },
    async run(ctx) {
      const result = await generateWhatif(ctx.input as unknown as WhatifStoryInput, catalog, config, ctx, ctx.progress)
      ctx.signal.throwIfAborted()
      ctx.progress('save', 90, '이야기를 저장하고 있어요.')
      await ctx.warn(result.warnings)
      const captions = await generateWhatifCaptions(result.story, ctx.input.provider === 'rules' || result.log.elapsedMs > 150_000 ? undefined : config, ctx)
      const captionFile = join(paths.project(ctx.job.projectId).directory, 'whatif-captions.json')
      await writeJson({ file: captionFile, temp: `${captionFile}.part` }, { story: result.story, captions })
      const planId = await savePlan(paths, ctx.job.projectId, result.plan)
      const file = paths.jobFile(ctx.job.projectId, ctx.job.id, 'whatif-log.json')
      await writeJson({ file, temp: `${file}.part` }, result.log)
      return { planId, captions, artifacts: [await fileArtifact(file, 'json', '이야기 생성 기록')] }
    },
  }
}
