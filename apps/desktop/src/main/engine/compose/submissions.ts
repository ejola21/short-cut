import type { Jumpcut, SceneCatalog, Track } from '@short-cut/schema'
import planSchema from '../../../../../../packages/schema/plan.schema.json' with { type: 'json' }
import type { Settings } from '../../../shared/workflow.ts'
import { ApiError, invalidInput, notFound } from '../errors.ts'
import { isReadableFile } from '../paths.ts'
import type { enginePaths } from '../paths.ts'
import { readJson } from '../files.ts'
import { renderMedia } from '../render/render-job.ts'
import { saveDeck } from '../render/decks.ts'
import { savePlan } from '../render/plans.ts'
import type { Route } from '../transport.ts'
import { ajv } from '../validation.ts'
import { readTranscript } from '../analysis/transcript.ts'
import { validateProjectComposition } from './compose-job.ts'
import { briefSchema, composePrompt } from './rules.ts'
import type { Brief, ComposeInput, Target } from './rules.ts'

type Submission = { target: Target; brief?: Brief; document?: Record<string, unknown>; jumpcut?: Jumpcut }
const validSubmission = ajv.compile<Submission>({
  type: 'object', additionalProperties: false, required: ['target'],
  properties: {
    target: { enum: ['reel', 'cardnews'] },
    brief: briefSchema,
    document: { type: 'object' },
    jumpcut: planSchema.properties.jumpcut,
  },
})

export async function compositionSubmission(paths: ReturnType<typeof enginePaths>, id: string,
  catalog: SceneCatalog | undefined, endpoint: string, body: unknown, settings?: Route, sceneDirectory?: string) {
  if (!catalog) throw notFound()
  if (!validSubmission(body)) throw invalidInput('구성 종류와 주제, 키워드, JSON 입력을 확인해 주세요.')
  const { target, brief = {}, document, jumpcut } = body
  const submitting = endpoint === 'composition/submit'
  if (submitting !== Boolean(document)) throw invalidInput('제출할 JSON 객체를 확인해 주세요.')
  if (jumpcut !== undefined && (target !== 'reel' || !submitting)) throw invalidInput('점프컷은 릴스 구성을 보낼 때 골라 주세요.')
  const prefs = settings && (await settings({ method: 'GET', url: new URL('http://127.0.0.1/v1/settings'), body: undefined })).body
  const { look, accent, sfx } = (prefs ?? {}) as Partial<Settings>
  const media = target === 'reel' ? await renderMedia(paths, id) : undefined
  const [script, hasTrack, hasMask] = await Promise.all([
    readTranscript(paths, id),
    media && isReadableFile(media.trackFile.file),
    media && isReadableFile(media.maskFile),
  ])
  if (target === 'reel' && (!script || !(script.durationSec > 0))) throw invalidInput('먼저 영상의 대본 분석을 끝내 주세요.')
  const input: ComposeInput & { jumpcut?: Jumpcut } = {
    target, sfx, jumpcut, brief: { look, accent: accent ?? undefined, ...brief },
    lines: script?.segments ?? [], duration: script?.durationSec ?? 0, hasTrack: Boolean(hasTrack), hasMask,
  }

  if (!document) {
    const { system, user, truncated } = composePrompt(catalog, input)
    return { status: 200, body: { text: system + '\n\n' + user, truncated, duration: input.duration } }
  }
  let checked
  try {
    const track = media && hasTrack ? await readJson<Track>(media.trackFile) : undefined
    checked = await validateProjectComposition(target === 'reel' ? { ...document, jumpcut } : document, catalog, input, Boolean(hasMask), true,
      target === 'reel' ? { transcript: script, track, hasMask } : undefined, sceneDirectory)
  } catch (error) {
    if (!(error instanceof ApiError) || error.status !== 400) throw error
    const help = target === 'reel' ? '계획의 필수 키, 영상 길이와 장면 옵션' : '묶음의 필수 키, 슬라이드 수와 카드 옵션'
    throw invalidInput(`${error.message} compose_brief의 스키마에 맞춰 ${help}을 확인하고 다시 제출해 주세요.`)
  }
  const warnings = [...new Set([...checked.warnings, ...checked.findings.map(({ message }) => message)])]
  return { status: 201, body: checked.target === 'reel'
    ? { planId: await savePlan(paths, id, checked.value), warnings }
    : { deckId: await saveDeck(paths, id, checked.value), warnings } }
}
