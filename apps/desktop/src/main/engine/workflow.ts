import { listVoices } from './overseas/voices.ts'
import { expandWhatif, validateWhatif } from './compose/whatif.ts'
import { readTranscript } from './analysis/transcript.ts'
import type { AnalysisInfo } from './analysis/analyze.ts'
import { compositionSubmission } from './compose/submissions.ts'
import type { CutList, Plan, SceneCatalog, Transcript } from '@short-cut/schema'
import { applySet } from '../../../../../packages/scenes/_sets/apply.mjs'
import { matchesSet } from '../../../../../packages/mcp-adapter/src/scene-lookup.mjs'
import type { GuideState, Settings } from '../../shared/workflow.ts'
import { ApiError, invalidInput, notFound } from './errors.ts'
import { themeForBrief } from './compose/rules.ts'
import { readJson, writeJson } from './files.ts'
import type { enginePaths } from './paths.ts'
import { readDeck, saveDeck } from './render/decks.ts'
import { readPlan, savePlan } from './render/plans.ts'
import { buildGraphicPlan } from './render/graphic-plan.ts'
import { parsePlan } from './render/validate-plan.ts'
import type { Route } from './transport.ts'
import { isId, ulidPattern } from './types.ts'
import { ajv } from './validation.ts'
import planSchema from '../../../../../packages/schema/plan.schema.json' with { type: 'json' }

type Paths = ReturnType<typeof enginePaths>
const guideSchema = ajv.compile<GuideState>({
  type: 'object', additionalProperties: false, required: ['kind', 'step', 'choices', 'topic', 'keyword', 'template', 'jobs'],
  properties: {
    kind: { enum: ['reel', 'cardnews', 'graphic', 'whatif'] }, step: { type: 'integer', minimum: 1, maximum: 6 },
    choices: { type: 'object', additionalProperties: false, required: ['cut', 'auto', 'position', 'full'],
      properties: { cut: { type: 'boolean' }, auto: { type: 'boolean' }, full: { type: 'boolean' },
        position: { enum: ['auto', 'bottom', 'top'] }, jumpcut: planSchema.properties.jumpcut } },
    topic: { type: 'string', maxLength: 100 }, keyword: { type: 'string', maxLength: 60 }, template: { type: 'string', maxLength: 100 },
    jobs: { type: 'object', additionalProperties: false, properties: Object.fromEntries(
      ['analysis', 'recut', 'reframe', 'compose', 'stills', 'video', 'render', 'cards'].map((key) => [key, { type: 'string', pattern: ulidPattern }])) },
    planId: { type: 'string', pattern: ulidPattern }, deckId: { type: 'string', pattern: ulidPattern },
  },
})
const editsSchema = ajv.compile<{ segments: { id: string; text: string }[] }>({
  type: 'object', required: ['segments'], additionalProperties: false,
  properties: { segments: { type: 'array', maxItems: 10000, items: { type: 'object', required: ['id', 'text'],
    additionalProperties: false, properties: { id: { type: 'string', maxLength: 100 }, text: { type: 'string', maxLength: 2000 } } } } },
})
const setInputSchema = ajv.compile<{ setId: string; planId?: string }>({
  type: 'object', additionalProperties: false, required: ['setId'],
  properties: { setId: { type: 'string', pattern: '^[Ss][0-9]{1,2}$' },
    planId: { type: 'string', pattern: ulidPattern } },
})

export function editTranscript(original: Transcript, edits: { id: string; text: string }[]): Transcript {
  const texts = new Map(edits.map(({ id, text }) => [id, text.trim()]))
  const ids = new Set(original.segments.map(({ id }) => id))
  if (texts.size !== edits.length || [...texts.keys()].some((id) => !ids.has(id))) throw invalidInput('수정할 문장을 확인해 주세요.')
  return { ...original, segments: original.segments.map((segment) => {
    const text = texts.get(segment.id)
    if (text === undefined || text === segment.text.trim()) return segment
    const tokens = text.split(/\s+/u).filter(Boolean)
    const source = segment.words.length ? segment.words : [{ start: segment.start, end: segment.end, p: 1, text: segment.text }]
    const words = tokens.map((word, index) => {
      const left = index * source.length / tokens.length, right = (index + 1) * source.length / tokens.length
      const first = source[Math.floor(left)], last = source[Math.ceil(right) - 1]
      return { text: word, p: first.p,
        start: first.start + (first.end - first.start) * (left % 1),
        end: right % 1 ? last.start + (last.end - last.start) * (right % 1) : last.end }
    })
    return { ...segment, text, words }
  }) }
}

export function workflowRoute(paths: Paths, getProject: (id: string) => unknown, catalog?: SceneCatalog, settings?: Route, sceneDirectory?: string): Route {
  return async (request) => {
    const { method, body, url: { pathname } } = request
    if (method === 'GET' && pathname === '/v1/voices') return { status: 200, body: await listVoices(paths.dataDirectory) }
    if (method === 'GET' && pathname === '/v1/catalog') {
      if (!catalog) throw notFound()
      return { status: 200, body: catalog }
    }
    if (/^\/v1\/(settings|providers|secrets\/[^/]+)$/u.test(pathname)) {
      if (!settings) throw notFound()
      return settings(request)
    }
    const entry = /^\/v1\/projects\/([^/]+)\/(analysis|transcript|plans(?:\/latest)?|graphic-plan|whatif-validate|set-plan|decks(?:\/latest)?|composition\/(?:brief|submit)|ui-state)$/u.exec(pathname)
    if (!entry) throw notFound()
    const [, id, endpoint] = entry
    if (!isId(id)) throw invalidInput()
    getProject(id)
    switch (`${method} ${endpoint}`) {
      case 'GET analysis': {
        const [transcript, cuts, steps] = await Promise.all([readTranscript(paths, id),
          readJson<CutList>(paths.analysisFile(id, 'cutlist.json')), readJson<AnalysisInfo>(paths.project(id).analysisInfo)])
        return { status: 200, body: { transcript, cuts, steps, reframe: steps?.reframe } }
      }
      case 'PUT transcript': {
        if (!editsSchema(body)) throw invalidInput()
        const original = await readJson<Transcript>(paths.analysisFile(id, 'transcript.json'))
        if (!original) throw notFound()
        const edited = editTranscript(original, body.segments)
        await writeJson(paths.analysisFile(id, 'transcript.edited.json'), edited)
        return { status: 200, body: edited }
      }
      case 'GET plans/latest': return { status: 200, body: await readPlan(paths, id) }
      case 'GET decks/latest': return { status: 200, body: await readDeck(paths, id) }
      case 'POST plans': return { status: 201, body: { id: await savePlan(paths, id, body) } }
      case 'POST whatif-validate': {
        if (!catalog) throw notFound()
        if (!body || typeof body !== 'object' || Array.isArray(body)) throw invalidInput()
        const { story, seconds } = body as { story?: unknown; seconds?: unknown }
        if (typeof seconds !== 'number') throw invalidInput()
        const plan = expandWhatif(validateWhatif(story, catalog, seconds), seconds)
        return { status: 200, body: { plan } }
      }
      case 'POST set-plan': {
        if (!catalog) throw notFound()
        if (!setInputSchema(body)) throw invalidInput('세트 번호를 확인해 주세요.')
        const set = catalog.sets?.find((entry) => matchesSet(entry, body.setId))
        if (!set) throw notFound('세트를 찾을 수 없어요.')
        const script = await readTranscript(paths, id)
        if (!script || !(script.durationSec > 0)) throw invalidInput('먼저 영상의 대본 분석을 끝내 주세요.')
        const existing = await readPlan(paths, id, body.planId).catch((error: unknown) => {
          if (body.planId || !(error instanceof ApiError) || error.status !== 404) throw error
        })
        const base: Plan = existing ? parsePlan(existing.plan) : {
          schemaVersion: 1, kind: 'reel', seed: 0, output: { width: 1080, height: 1920, fps: 30 },
          source: { kind: 'analysis', path: '', durationSec: script.durationSec }, items: [],
        }
        if (base.source.kind !== 'analysis') throw invalidInput('말하는 영상에 세트를 넣을 수 있어요.')
        base.source.durationSec = script.durationSec
        if (!existing && settings) {
          const { body: prefs } = await settings({ method: 'GET', url: new URL('/v1/settings', request.url), body: undefined })
          const { look, accent, sfx } = prefs as Settings
          base.theme = themeForBrief({ look, accent: accent ?? undefined })
          base.sfx = sfx
        }
        const plan = applySet(base, set, catalog.scenes)
        return { status: 201, body: { planId: await savePlan(paths, id, plan), plan } }
      }
      case 'POST graphic-plan': {
        if (!catalog) throw notFound()
        const plan = buildGraphicPlan(body, catalog)
        if (settings) {
          const { body: prefs } = await settings({ method: 'GET', url: new URL('/v1/settings', request.url), body: undefined })
          const { look, accent } = prefs as Settings
          plan.theme = { preset: look, ...(accent && { overrides: { accent } }) }
        }
        return { status: 201, body: { planId: await savePlan(paths, id, plan), plan } }
      }
      case 'POST decks': return { status: 201, body: { id: await saveDeck(paths, id, body) } }
      case 'POST composition/brief':
      case 'POST composition/submit': return compositionSubmission(paths, id, catalog, endpoint, body, settings, sceneDirectory)
      case 'GET ui-state': return { status: 200, body: await readJson(paths.project(id).uiState) ?? null }
      case 'PUT ui-state':
        if (!guideSchema(body)) throw invalidInput()
        await writeJson(paths.project(id).uiState, body)
        return { status: 200, body }
      default: throw notFound()
    }
  }
}
