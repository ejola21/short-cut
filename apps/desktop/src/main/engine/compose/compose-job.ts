import { performance } from 'node:perf_hooks'
import { join } from 'node:path'
import type { CutList, Jumpcut, SceneCatalog, Track } from '@short-cut/schema'
import { invalidInput } from '../errors.ts'
import { readTranscript } from '../analysis/transcript.ts'
import { readJson, writeJson } from '../files.ts'
import type { JobHandler } from '../handlers.ts'
import { isReadableFile } from '../paths.ts'
import type { enginePaths } from '../paths.ts'
import { jumpcutBoundaries, projectCameraCrops } from '../render/camera.ts'
import { parseDeck, saveDeck, validateDeck } from '../render/decks.ts'
import { savePlan } from '../render/plans.ts'
import { fileArtifact, renderMedia } from '../render/render-job.ts'
import { parsePlan, snapPlanEnd, validatePlan } from '../render/validate-plan.ts'
import { scriptBeats } from './beats.ts'
import { shortlist } from './candidates.ts'
import { usableTrack } from './layout-audit.ts'
import { emojiUrl } from '../../../../../../packages/scenes/_kit/emoji/index.mjs'
import { checkScriptSlots } from './script-slots.ts'
import { repairLayout } from './repair-layout.ts'
import type { ComposeLayoutInput } from './layout-audit.ts'
import { repairCopy, repairReel } from './repair-reel.ts'
import { checkEvidenceNumbers, normalizeComposition } from './normalize.ts'
import { providerIds, providerTokenLimit } from './providers.ts'
import type { ComposeProvider, ProviderId, Tier, Usage } from './providers.ts'
import { briefSchema, checkDeckRules, checkReelRules, composePrompt, extractJsonObject, jumpcutSchema, themeForBrief } from './rules.ts'
import type { Brief, ComposeInput, Target } from './rules.ts'
import { composeDeckByRules, composeReelByRules } from './rules-composer.ts'

type Paths = ReturnType<typeof enginePaths>
export type ProviderConfiguration = {
  priority: ProviderId[]
  providers: ComposeProvider[]
  model(id: ProviderId, tier: Tier): string | undefined
}
type Input = { target: Target; brief?: Brief; provider?: ProviderId | 'auto' | 'rules'; quality?: Tier; templateId?: string; jumpcut?: Jumpcut }
const inputSchema = {
  type: 'object', additionalProperties: false, required: ['target'],
  properties: {
    target: { enum: ['reel', 'cardnews'] },
    brief: briefSchema,
    jumpcut: jumpcutSchema,
    templateId: { type: 'string', maxLength: 100 },
    provider: { enum: ['auto', ...providerIds, 'rules'] }, quality: { enum: ['fast', 'best'] },
  },
}

function prepareComposition(raw: unknown, catalog: SceneCatalog, input: ComposeInput, hasMask: boolean, repair: boolean) {
  const themed = raw && typeof raw === 'object' && !Array.isArray(raw)
    ? { ...raw, theme: themeForBrief(input.brief) } : raw
  if (input.target === 'reel') {
    const normalized = normalizeComposition(themed, catalog, input)
    const parsed = parsePlan(normalized.value)
    for (const item of parsed.items) item.end = snapPlanEnd(item.end, input.duration, parsed.output.fps)
    const repairs = repair ? repairReel(parsed, catalog, input) : new Map<string, string>()
    const findings = repair ? normalized.findings.filter(({ code }) => code !== 'hook_fast') :
      [...normalized.findings, ...checkReelRules(parsed, catalog, input)]
    if (repair && normalized.findings.some(({ code }) => code === 'hook_fast')) {
      repairs.set('hook_fast', '도입부에 맞지 않는 빠른 화면 효과를 뺐어요.')
    }
    parsed.source = { kind: 'analysis', path: '', durationSec: input.duration }
    const { plan, warnings } = validatePlan(parsed, catalog,
      { durationSec: input.duration, transcript: input.lines.length > 0, track: input.hasTrack, mask: hasMask })
    const evidence = checkEvidenceNumbers(plan, catalog, input)
    const slotMessages = {
      sample_copy: '대본과 맞지 않는 예시 문구를 바꾸거나 비웠어요.',
      unfinished_phrase: '중간에 끊긴 문구를 바꾸거나 비웠어요.',
    }
    const cleanSlots = () => {
      for (const item of plan.items) {
        if (item.sceneId !== 'prop.emoji-stickers' || typeof item.params.text !== 'string') continue
        const glyphs = item.params.text.split('|').map((part) => part.trim())
        const supported = glyphs.filter((glyph) => emojiUrl(glyph))
        if (supported.length === glyphs.length) continue
        const scene = catalog.scenes.find(({ id }) => id === item.sceneId)!
        const fields = scene.options.properties as Record<string, { default?: string }>
        item.params.text = supported.length ? supported.join('|') : fields.text.default
        repairs.set('sticker_copy', '스티커에 넣을 수 없는 글자는 빼고 이모지를 넣었어요.')
      }
      const counts = checkScriptSlots(plan, catalog, input, true)
      for (const code of Object.keys(slotMessages) as (keyof typeof slotMessages)[]) {
        if (counts[code]) repairs.set(code, slotMessages[code])
      }
    }
    cleanSlots()
    if (repair) for (const [code, message] of repairCopy(plan, catalog, input)) repairs.set(code, message)
    return { plan, finish(layoutInput?: ComposeLayoutInput) {
      const layout = layoutInput && repairLayout(plan, catalog, input, layoutInput)
      if (layout?.repairs.length) cleanSlots()
      if (layout?.repairs.length) for (const [code, message] of repairCopy(plan, catalog, input)) repairs.set(code, message)
      const checked = [...evidence, ...checkReelRules(plan, catalog, input)]
      return { target: 'reel' as const, value: plan, warnings: [...warnings, ...repairs.values(), ...(layout?.warnings ?? [])],
        repairs: [...repairs.keys(), ...(layout?.repairs ?? [])], layout, findings: [...new Map([...findings, ...checked].map((finding) => [finding.code, finding])).values()] }
    } }
  }
  const { deck, warnings } = validateDeck(themed, catalog)
  const slotCounts = checkScriptSlots(deck, catalog, input, true)
  if (slotCounts.sample_copy || slotCounts.unfinished_phrase) warnings.push('대본과 맞지 않거나 중간에 끊긴 문구를 바꾸거나 비웠어요.')
  if (input.cardSequence && input.cardSequence.join() !== deck.slides.map(({ cardId }) => cardId).join()) {
    throw invalidInput('선택한 카드 순서와 구성이 다릅니다.')
  }
  return { plan: undefined, finish: () => ({ target: 'cardnews' as const, value: deck, warnings, findings: checkDeckRules(deck, catalog) }) }
}

export function validateComposition(raw: unknown, catalog: SceneCatalog, input: ComposeInput, hasMask: boolean,
  repair = false, layoutInput?: ComposeLayoutInput) {
  return prepareComposition(raw, catalog, input, hasMask, repair).finish(layoutInput)
}

export async function validateProjectComposition(raw: unknown, catalog: SceneCatalog, input: ComposeInput,
  hasMask: boolean, repair: boolean, layoutInput: ComposeLayoutInput | undefined, sceneDirectory?: string, signal?: AbortSignal) {
  const prepared = prepareComposition(raw, catalog, input, hasMask, repair)
  const plan = prepared.plan
  const track = usableTrack(layoutInput?.track)
  if (!plan || !track || !sceneDirectory) return prepared.finish(layoutInput)
  const output = { ...plan.output, fps: plan.output.fps ?? 30 }
  const crops = await projectCameraCrops(plan, catalog, sceneDirectory, track, output, input.duration, signal, layoutInput?.cuts)
  return prepared.finish({ ...layoutInput, crops })
}

const retryMessages = {
  network: '이전 응답을 받지 못했어요. 요청 형식에 맞는 JSON 객체 하나를 보내 주세요.',
  json: '완전한 JSON 객체 하나를 반환해 주세요.',
  schema: '출력 스키마의 필수 키, 값 범위, 장면 또는 카드 옵션을 확인해 주세요.',
}

export function composeHandler(paths: Paths, catalog: SceneCatalog, sceneDirectory: string, config?: ProviderConfiguration, settings?: import('../transport.ts').Route): JobHandler {
  const today = join(sceneDirectory, 'card', 'templates', 'tpl.today-expression.json')
  return {
    type: 'compose', lane: 'ai', inputSchema,
    async preflight(raw, project) {
      const input = raw as Input
      if (input.jumpcut !== undefined && input.target !== 'reel') throw invalidInput('점프컷은 릴스에서 골라 주세요.')
      if (input.templateId && (input.target !== 'cardnews' || !catalog.templates?.some(({ id, deck }) => id === input.templateId && deck))) {
        throw invalidInput('카드뉴스 템플릿을 확인해 주세요.')
      }
      const script = await readTranscript(paths, project.id)
      if (input.target === 'reel' && (!script || !(script.durationSec > 0))) throw invalidInput('먼저 대본 분석을 끝내 주세요.')
      if (input.target === 'cardnews' && !script?.segments.length && !input.brief?.topic?.trim()) {
        throw invalidInput('카드뉴스 주제를 넣거나 대본 분석을 끝내 주세요.')
      }
    },
    async run(ctx) {
      const started = performance.now()
      const { target, brief = {}, quality = 'fast', provider = 'auto', templateId, jumpcut } = ctx.input as Input
      const { projectId, id } = ctx.job
      const media = target === 'reel' ? await renderMedia(paths, projectId) : undefined
      const [script, hasTrack, hasMask, preferences] = await Promise.all([
        readTranscript(paths, projectId),
        media && isReadableFile(media.trackFile.file),
        media && isReadableFile(media.maskFile),
        settings?.({ method: 'GET', url: new URL('http://127.0.0.1/v1/settings'), body: undefined }),
      ])
      const track = media && hasTrack ? await readJson<Track>(media.trackFile) : undefined
      const cuts = track && jumpcut && jumpcut !== 'none'
        ? jumpcutBoundaries(await readJson<CutList>(paths.analysisFile(projectId, 'cutlist.json')), track.fps) : undefined
      const layoutInput: ComposeLayoutInput | undefined = media ? { transcript: script, track, hasMask, cuts } : undefined
      const template = templateId ? catalog.templates?.find(({ id }) => id === templateId)?.deck : undefined
      const { look, accent, sfx } = (preferences?.body ?? {}) as Partial<import('../../../shared/workflow.ts').Settings>
      const input: ComposeInput = { target, brief: { look, accent: accent ?? undefined, ...brief }, sfx, jumpcut,
        cardSequence: template?.slides.map(({ cardId }) => cardId), lines: script?.segments ?? [],
        duration: script?.durationSec ?? 0, hasTrack: Boolean(hasTrack), hasMask }
      const available = new Map(config?.providers.map((item) => [item.id, item]))
      const warnings: string[] = []
      const candidates = provider === 'rules' ? [] : provider === 'auto' ? config?.priority ?? [] : [provider]
      const discovery = AbortSignal.any([ctx.signal, AbortSignal.timeout(12_000)])
      let selected: ComposeProvider | undefined
      let model: string | undefined
      ctx.progress('select', 5, '사용할 구성 공급자를 확인하고 있어요.')
      for (const id of candidates) {
        const candidate = available.get(id)
        const configuredModel = config?.model(id, quality)
        if (!candidate || !configuredModel || !/^[a-z0-9][a-z0-9._:/-]{0,127}$/iu.test(configuredModel) || discovery.aborted) continue
        try {
          if (!(await candidate.detect(discovery, ctx.trackChild)).available) continue
        } catch {
          ctx.signal.throwIfAborted()
          continue
        }
        selected = candidate
        model = configuredModel
        break
      }
      ctx.signal.throwIfAborted()
      let attempts = 0
      let usage: Usage | undefined
      let validated: ReturnType<typeof validateComposition> | undefined
      const retryErrors: string[] = []
      if (selected) {
        const remaining = Math.max(1, Math.floor(175_000 - (performance.now() - started)))
        const signal = AbortSignal.any([ctx.signal, AbortSignal.timeout(remaining)])
        while (attempts < 2 && !signal.aborted && !validated) {
          const { system, user, truncated } = composePrompt(catalog, input, retryErrors)
          if (!attempts && truncated) warnings.push('공급자에게 보낸 대본은 2만 자로 제한했어요.')
          ctx.progress('compose', 20 + attempts * 25, attempts ? '출력 형식을 고쳐 다시 요청하고 있어요.' : '공급자에게 구성을 요청하고 있어요.')
          attempts++
          let completion
          try {
            completion = await selected.complete({ system, user, tier: quality, maxOutputTokens: providerTokenLimit },
              { signal, trackChild: ctx.trackChild })
          } catch {
            ctx.signal.throwIfAborted()
            retryErrors.push(retryMessages.network)
            continue
          }
          if (completion.usage) usage = {
            input: (usage?.input ?? 0) + completion.usage.input, output: (usage?.output ?? 0) + completion.usage.output,
          }
          let raw: unknown
          try { raw = extractJsonObject(completion.text) } catch { retryErrors.push(retryMessages.json); continue }
          try {
            validated = await validateProjectComposition(raw, catalog, input, Boolean(hasMask), true, layoutInput, sceneDirectory, ctx.signal)
            if (validated.target === 'cardnews' && template?.gallery) {
              const { value } = validated
              value.gallery = template.gallery
              value.legacyId = template.legacyId
              value.group = template.group
              for (const [index, slide] of value.slides.entries()) {
                const { image, grid, gridImages, number, large } = template.slides[index].params
                Object.assign(slide.params, Object.fromEntries(Object.entries({ image, grid, gridImages, number, large })
                  .filter(([, item]) => item !== undefined)))
              }
              validated.findings = checkDeckRules(value, catalog)
            }
          } catch {
            validated = undefined
            retryErrors.push(retryMessages.schema)
          }
        }
      }
      ctx.signal.throwIfAborted()
      const fallback = !validated && provider !== 'rules'
      if (fallback) warnings.push(selected ? '공급자 응답을 사용할 수 없어 규칙으로 구성했어요.' : '쓸 수 있는 공급자가 없어 규칙으로 구성했어요.')
      if (!validated) {
        const raw = target === 'reel' ? composeReelByRules(input, catalog) :
          composeDeckByRules(input, template ?? parseDeck(await readJson({ file: today, temp: today })))
        validated = await validateProjectComposition(raw, catalog, input, Boolean(hasMask), false, layoutInput, sceneDirectory, ctx.signal)
      }
      ctx.progress('save', 90, '검증을 마친 구성을 저장하고 있어요.')
      await ctx.warn([...new Set([...warnings, ...validated.warnings, ...validated.findings.map(({ message }) => message)])])
      ctx.signal.throwIfAborted()
      const reference = validated.target === 'reel'
        ? { planId: await savePlan(paths, projectId, validated.value) }
        : { deckId: await saveDeck(paths, projectId, validated.value) }
      const file = paths.jobFile(projectId, id, 'compose-log.json')
      await writeJson({ file, temp: `${file}.part` }, {
        ...(validated.target === 'reel' && validated.layout && { layout: { before: validated.layout.before, after: validated.layout.after } }),
        ...(target === 'reel' && { suggestedSets: shortlist(catalog, scriptBeats(input.lines, input.duration), input).suggestedSets.map(({ id }) => id) }),
        provider: selected?.id ?? 'rules', model, attempts, elapsedMs: Math.round(performance.now() - started), usage, fallback,
      })
      return { ...reference, artifacts: [await fileArtifact(file, 'json', '구성 기록')] }
    },
  }
}
