import { isAbsolute } from 'node:path'
import { ApiError, invalidInput, notFound } from './errors.ts'
import type { Route } from './transport.ts'
import type { JobQueue } from './queue.ts'
import type { Store } from './store.ts'
import type { Health, Job, JobResult, JobStart, ProjectCreate } from '@short-cut/schema'
import { isId, jobStatuses, jobTypes, ulidPattern } from './types.ts'
import { topicsInputSchema } from './compose/whatif-topics.ts'
import { ajv } from './validation.ts'

const validateTopics = ajv.compile(topicsInputSchema)

const validateProject = ajv.compile<ProjectCreate>({
  type: 'object', required: ['kind'], additionalProperties: false,
  properties: {
    kind: { enum: ['reel', 'cardnews'] },
    title: { type: 'string', maxLength: 100 },
    sourcePath: { type: 'string' },
    flow: { const: 'overseas' },
  },
})

const validateJob = ajv.compile<JobStart>({
  type: 'object', required: ['projectId', 'type', 'input'], additionalProperties: false,
  properties: {
    projectId: { type: 'string', pattern: ulidPattern },
    type: { enum: jobTypes },
    input: { type: 'object' },
  },
})

const validateAnswer = ajv.compile<{ answer: unknown }>({
  type: 'object', required: ['answer'], properties: { answer: {} },
})

export function requireId(id: string) {
  if (!isId(id)) throw invalidInput('식별자 형식을 확인해 주세요.')
  return id
}

export function createRouter(store: Store, queue: JobQueue, engineVersion: string, runtimeStatus: () => Promise<Health['runtime']>, extension?: Route, openResult?: (job: Job) => string | undefined): Route {
  return async (request) => {
    const { method, url, body } = request
    const path = url.pathname
    if (method === 'GET' && path === '/v1/health') {
      const health: Health = { apiVersion: 'v1', engineVersion, runtime: await runtimeStatus() }
      return { status: 200, body: health }
    }
    if (path === '/v1/projects') {
      if (method === 'GET') return { status: 200, body: store.listProjects() }
      if (method === 'POST') {
        if (!validateProject(body)) throw invalidInput()
        if (body.sourcePath !== undefined && !isAbsolute(body.sourcePath)) {
          throw invalidInput('원본 영상의 절대 경로를 보내 주세요.')
        }
        return { status: 201, body: await store.createProject(body) }
      }
    }
    if (method === 'POST' && path === '/v1/whatif/topics') {
      if (!validateTopics(body)) throw invalidInput()
      // This first-step API has no project yet. The queue still needs a durable owner.
      const project = await store.createProject({ kind: 'reel', title: '주제 추천' })
      const job = await queue.start({ projectId: project.id, type: 'whatif-topics', input: body as Record<string, unknown> })
      return { status: 202, body: { jobId: job.id } }
    }
    const rights = /^\/v1\/projects\/([^/]+)\/(rights-check|overseas-script|narrate)$/.exec(path)
    if (method === 'POST' && rights) {
      const job = await queue.start({ projectId: requireId(rights[1]), type: rights[2] as 'rights-check' | 'overseas-script' | 'narrate', input: body as Record<string, unknown> })
      return { status: 202, body: { jobId: job.id } }
    }
    const whatif = /^\/v1\/projects\/([^/]+)\/whatif-story$/.exec(path)
    if (method === 'POST' && whatif) {
      const job = await queue.start({ projectId: requireId(whatif[1]), type: 'whatif-story', input: body as Record<string, unknown> })
      return { status: 202, body: { jobId: job.id } }
    }
    const project = /^\/v1\/projects\/([^/]+)$/.exec(path)
    if (method === 'GET' && project) return { status: 200, body: store.getProject(requireId(project[1])) }
    if (path === '/v1/jobs') {
      if (method === 'GET') {
        const projectId = url.searchParams.get('projectId')
        const requestedStatus = url.searchParams.get('status')
        const status = jobStatuses.find((status) => status === requestedStatus)
        if (requestedStatus !== null && !status) throw invalidInput('작업 상태를 확인해 주세요.')
        return { status: 200, body: store.listJobs(projectId === null ? undefined : requireId(projectId), status) }
      }
      if (method === 'POST') {
        if (!validateJob(body)) throw invalidInput()
        return { status: 202, body: await queue.start(body) }
      }
    }
    const jobPath = /^\/v1\/jobs\/([^/]+)(?:\/(result|cancel|input|open))?$/.exec(path)
    if (jobPath) {
      const id = requireId(jobPath[1])
      const operation = jobPath[2]
      if (method === 'GET' && !operation) return { status: 200, body: store.getJob(id) }
      if (method === 'GET' && operation === 'result') {
        const job = store.getJob(id)
        if (job.status !== 'completed') {
          throw new ApiError(409, 'job_not_completed', '아직 작업 결과를 받을 수 없습니다.')
        }
        return { status: 200, body: {
          artifacts: job.artifacts ?? [],
          ...(job.planId && { planId: job.planId }), ...(job.deckId && { deckId: job.deckId }),
          ...(job.captions && { captions: job.captions }),
          ...(job.whatifChecks && { whatifChecks: job.whatifChecks }),
          ...job.rightsCheck,
          ...(job.overseasScript && { overseasScript: job.overseasScript }),
          ...(job.topics && { topics: job.topics }),
          ...(['compose', 'whatif-story', 'whatif-topics', 'overseas-script', 'narrate'].includes(job.type) && { warnings: job.warnings ?? [] }),
        } satisfies JobResult }
      }
      if (method === 'POST' && operation === 'open' && openResult) {
        const job = store.getJob(id)
        if (job.status !== 'completed') throw new ApiError(409, 'job_not_completed', '아직 열 수 있는 작업 결과가 없습니다.')
        if (!['render', 'cardnews'].includes(job.type)) throw invalidInput('완성된 릴스나 카드뉴스 작업 번호를 보내 주세요.')
        const path = openResult(job)
        if (!path) throw notFound('완성 파일을 찾을 수 없습니다.')
        return { status: 200, body: { path } }
      }
      if (method === 'POST' && operation === 'cancel') {
        return { status: 202, body: await queue.cancel(id) }
      }
      if (method === 'POST' && operation === 'input') {
        if (!validateAnswer(body)) throw invalidInput('질문에 대한 답을 보내 주세요.')
        return { status: 202, body: await queue.answer(id, body.answer) }
      }
    }
    if (extension) return extension(request)
    throw notFound()
  }
}
