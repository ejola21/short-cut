import { monotonicFactory } from 'ulid'
import type { SceneCatalog } from '@short-cut/schema'
import { invalidInput } from '../errors.ts'
import { writeJson } from '../files.ts'
import type { JobContext } from '../handlers.ts'
import { isReadableFile } from '../paths.ts'
import type { enginePaths } from '../paths.ts'
import { isId, ulidPattern } from '../types.ts'
import { ajv } from '../validation.ts'
import { parsePlan, validatePlan } from './validate-plan.ts'
import { readSnapshot, saveSnapshot } from './snapshots.ts'
import type { PlanAnalysis } from './validate-plan.ts'

type Paths = ReturnType<typeof enginePaths>
const planId = monotonicFactory()
const properties = { planId: { type: 'string', pattern: ulidPattern }, plan: { type: ['object', 'null'] } }

function inputSchema(extra: Record<string, unknown>, required: string[]) {
  return {
    type: 'object', additionalProperties: false,
    required, properties: { ...properties, ...extra },
    oneOf: [
      { required: ['planId'], properties: { planId: properties.planId, plan: { type: 'null' } } },
      { required: ['plan'], properties: { planId: false, plan: { type: 'object' } } },
    ],
  }
}

export const previewInputSchema = inputSchema({
  mode: { enum: ['stills', 'video'] },
  times: { type: 'array', minItems: 1, maxItems: 12, items: { type: 'number', minimum: 0 } },
  compactContact: { type: 'boolean' },
  width: { type: 'integer', minimum: 1, default: 540 },
}, ['mode'])
export const renderInputSchema = inputSchema({ outputName: { type: 'string', minLength: 1 } }, ['outputName'])

const checkPreview = ajv.compile(previewInputSchema)
const checkRender = ajv.compile(renderInputSchema)

function projectId(id: string) {
  if (!isId(id)) throw invalidInput('프로젝트 식별자를 확인해 주세요.')
  return id
}

export async function savePlan(paths: Paths, project: string, raw: unknown) {
  parsePlan(raw)
  const id = planId()
  return saveSnapshot(paths.plan(projectId(project), id), id, raw)
}

export async function readPlan(paths: Paths, project: string, id?: string) {
  projectId(project)
  const result = await readSnapshot((selected) => paths.plan(project, selected), id, '계획')
  return { id: result.id, plan: result.data }
}

export async function prepareRenderPlan(
  paths: Paths, ctx: Pick<JobContext<Record<string, unknown>>, 'job' | 'input' | 'signal' | 'warn'>,
  type: 'preview' | 'render', catalog: SceneCatalog, analysis: PlanAnalysis,
) {
  const { projectId } = ctx.job
  ctx.signal.throwIfAborted()
  if (!(type === 'preview' ? checkPreview : checkRender)(ctx.input)) throw invalidInput('렌더 작업 입력을 확인해 주세요.')
  let planId: string
  let raw: unknown
  if (typeof ctx.input.planId === 'string') {
    const existing = await readPlan(paths, projectId, ctx.input.planId)
    planId = existing.id
    raw = existing.plan
  } else {
    raw = ctx.input.plan
    planId = ''
  }
  ctx.signal.throwIfAborted()
  const { plan, warnings } = validatePlan(raw, catalog, analysis)
  if ((plan.source.kind === 'analysis' || plan.source.kind === 'overseas' && !plan.overseas?.template) && !await isReadableFile(paths.analysisFile(projectId, 'cut.mp4').file)) {
    throw invalidInput('먼저 분석을 끝내 주세요')
  }
  if (!planId) planId = await savePlan(paths, projectId, raw)
  const file = paths.jobFile(projectId, ctx.job.id, 'plan.validated.json')
  await writeJson({ file, temp: `${file}.part` }, plan)
  await ctx.warn(warnings)
  return { planId, plan, warnings }
}
