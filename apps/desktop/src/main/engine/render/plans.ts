import { link, mkdir, readFile, rename, rm, writeFile } from 'node:fs/promises'
import { monotonicFactory } from 'ulid'
import type { SceneCatalog } from '@short-cut/schema'
import { invalidInput, notFound } from '../errors.ts'
import { readJson, writeJson } from '../files.ts'
import type { JobContext } from '../handlers.ts'
import { isReadableFile } from '../paths.ts'
import type { enginePaths } from '../paths.ts'
import { isId, ulidPattern } from '../types.ts'
import { ajv } from '../validation.ts'
import { parsePlan, validatePlan } from './validate-plan.ts'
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
  const { directory, info, latest } = paths.plan(projectId(project), id)
  await mkdir(directory, { recursive: true })
  try {
    await writeFile(info.temp, JSON.stringify(raw), { mode: 0o600, flag: 'wx' })
    await link(info.temp, info.file)
    await writeFile(latest.temp, `${id}\n`, { mode: 0o600, flag: 'wx' })
    await rename(latest.temp, latest.file)
  } finally {
    await Promise.all([rm(info.temp, { force: true }), rm(latest.temp, { force: true })])
  }
  return id
}

export async function readPlan(paths: Paths, project: string, id?: string) {
  projectId(project)
  const selected = id ?? (await readFile(paths.plan(project, '').latest.file, 'utf8').catch((error) => {
    if (error.code !== 'ENOENT') throw error
    throw notFound('저장한 계획이 없습니다.')
  })).trim()
  if (!isId(selected)) throw invalidInput('계획 식별자를 확인해 주세요.')
  const plan = await readJson(paths.plan(project, selected).info)
  if (plan === undefined) throw notFound('계획을 찾을 수 없습니다.')
  return { id: selected, plan }
}

export async function prepareRenderPlan(
  paths: Paths, ctx: Pick<JobContext<Record<string, unknown>>, 'job' | 'input' | 'signal' | 'warn'>,
  type: 'preview' | 'render', catalog: SceneCatalog, analysis: PlanAnalysis,
) {
  const { projectId } = ctx.job
  ctx.signal.throwIfAborted()
  if (!(type === 'preview' ? checkPreview : checkRender)(ctx.input)) throw invalidInput('렌더 작업 입력을 확인해 주세요.')
  if (!await isReadableFile(paths.analysisFile(projectId, 'cut.mp4').file)) throw invalidInput('먼저 분석을 끝내 주세요')
  let planId: string
  let raw: unknown
  if (typeof ctx.input.planId === 'string') {
    const existing = await readPlan(paths, projectId, ctx.input.planId)
    planId = existing.id
    raw = existing.plan
  } else {
    raw = ctx.input.plan
    planId = await savePlan(paths, projectId, raw)
  }
  ctx.signal.throwIfAborted()
  const { plan, warnings } = validatePlan(raw, catalog, analysis)
  const file = paths.jobFile(projectId, ctx.job.id, 'plan.validated.json')
  await writeJson({ file, temp: `${file}.part` }, plan)
  await ctx.warn(warnings)
  return { planId, plan, warnings }
}
