import { copyFile, link, mkdir, realpath, rm } from 'node:fs/promises'
import { monotonicFactory } from 'ulid'
import { directories, readJson, writeJson } from './files.ts'
import { invalidInput, notFound } from './errors.ts'
import { isReadableFile } from './paths.ts'
import type { enginePaths } from './paths.ts'
import { isId } from './types.ts'
import type { Job, JobStart, JobStatus, Project, ProjectCreate } from '@short-cut/schema'

type Paths = ReturnType<typeof enginePaths>
const nextId = monotonicFactory()

function newestFirst<T extends { id: string; updatedAt: string }>(left: T, right: T) {
  return right.updatedAt.localeCompare(left.updatedAt) || right.id.localeCompare(left.id)
}

export class Store {
  readonly paths: Paths
  private readonly onJobChange?: (job: Job) => void
  private readonly projects = new Map<string, Project>()
  private readonly jobs = new Map<string, Job>()
  private readonly writes = new Map<string, Promise<Job>>()
  private readonly lastProgressWrite = new Map<string, number>()

  private constructor(paths: Paths, onJobChange?: (job: Job) => void) {
    this.paths = paths
    this.onJobChange = onJobChange
  }

  static async load(paths: Paths, onJobChange?: (job: Job) => void) {
    const store = new Store(paths, onJobChange)
    await mkdir(paths.projects, { recursive: true })
    for (const id of (await directories(paths.projects)).filter(isId)) {
      const projectPaths = paths.project(id)
      const record = await readJson<Project & { schemaVersion: number }>(projectPaths.info)
      if (!record) continue
      if (record.id !== id || record.schemaVersion !== 1) throw new Error('프로젝트 파일이 올바르지 않습니다.')
      const { schemaVersion: _schemaVersion, ...project } = record
      store.projects.set(id, project)
      for (const jobId of (await directories(projectPaths.jobs)).filter(isId)) {
        const jobPaths = paths.job(id, jobId)
        const job = await readJson<Job>(jobPaths.info)
        if (!job) continue
        if (job.id !== jobId || job.projectId !== id || store.jobs.has(jobId)) {
          throw new Error('작업 파일의 식별자가 올바르지 않습니다.')
        }
        store.jobs.set(jobId, job)
        if (job.status === 'working' || job.status === 'input_required') {
          await store.updateJob(jobId, (current) => ({
            ...current,
            status: 'failed',
            question: undefined,
            error: { code: 'engine_restarted', message: '엔진이 다시 시작되어 작업이 중단되었습니다.', retryable: true },
          }))
        }
      }
    }
    return store
  }

  async createProject(input: ProjectCreate): Promise<Project> {
    const now = new Date().toISOString()
    const project = { ...input, id: nextId(), title: input.title ?? '제목 없는 프로젝트', createdAt: now, updatedAt: now }
    const paths = this.paths.project(project.id)
    const original = input.sourcePath && await realpath(input.sourcePath).catch(() => undefined)
    if (input.sourcePath !== undefined && !await isReadableFile(original || undefined)) {
      throw invalidInput('원본 영상을 읽을 수 없습니다.')
    }
    try {
      await mkdir(paths.inputs, { recursive: true })
      await mkdir(paths.jobs, { recursive: true })
      if (original && input.sourcePath) {
        const destination = this.paths.source(project.id, input.sourcePath)
        await link(original, destination).catch(() => copyFile(original, destination))
      }
      await writeJson(paths.info, { schemaVersion: 1, ...project })
    } catch (error) {
      await rm(paths.directory, { recursive: true, force: true })
      throw error
    }
    this.projects.set(project.id, project)
    return project
  }

  async markOverseas(id: string) {
    const project = { ...this.getProject(id), flow: 'overseas' as const, updatedAt: new Date().toISOString() }
    await writeJson(this.paths.project(id).info, { schemaVersion: 1, ...project })
    this.projects.set(id, project)
  }

  listProjects() {
    return [...this.projects.values()].sort(newestFirst).slice(0, 50)
  }

  getProject(id: string) {
    const project = this.projects.get(id)
    if (!project) throw notFound('프로젝트를 찾을 수 없습니다.')
    return project
  }

  async createJob(input: JobStart): Promise<Job> {
    this.getProject(input.projectId)
    const now = new Date().toISOString()
    const job: Job = {
      ...input, id: nextId(), status: 'working',
      progress: { stage: 'queued', percent: null, message: '작업을 기다리는 중입니다.' },
      createdAt: now, updatedAt: now,
    }
    const paths = this.paths.job(job.projectId, job.id)
    await mkdir(paths.artifacts, { recursive: true })
    await writeJson(paths.info, job)
    this.jobs.set(job.id, job)
    this.onJobChange?.(job)
    return job
  }

  getJob(id: string) {
    const job = this.jobs.get(id)
    if (!job) throw notFound('작업을 찾을 수 없습니다.')
    return job
  }

  listJobs(projectId?: string, status?: JobStatus) {
    return [...this.jobs.values()]
      .filter((job) => (!projectId || job.projectId === projectId) && (!status || job.status === status))
      .sort(newestFirst)
      .slice(0, 100)
  }

  recentWhatifQuestions() {
    return [...this.jobs.values()]
      .filter((job) => job.type === 'whatif-story' && job.status === 'completed' && typeof job.input.question === 'string')
      .sort(newestFirst).slice(0, 10).map((job) => job.input.question as string)
  }

  updateProgress(id: string, progress: Job['progress']) {
    return this.updateJob(id, (current) => {
      const now = performance.now()
      if (current.status !== 'working' || now - (this.lastProgressWrite.get(id) ?? -Infinity) < 250) return current
      this.lastProgressWrite.set(id, now)
      return { ...current, progress }
    })
  }

  async updateJob(id: string, update: (current: Job) => Job): Promise<Job> {
    const write = (this.writes.get(id) ?? Promise.resolve()).catch(() => {}).then(async () => {
      const current = this.getJob(id)
      const next = update(current)
      if (next === current) return current
      const job = { ...next, updatedAt: new Date().toISOString() }
      await writeJson(this.paths.job(job.projectId, job.id).info, job)
      this.jobs.set(id, job)
      if (job.status !== current.status || job.progress !== current.progress) this.onJobChange?.(job)
      if (job.status === 'completed' || job.status === 'failed' || job.status === 'cancelled') {
        this.lastProgressWrite.delete(id)
      }
      return job
    })
    this.writes.set(id, write)
    try {
      return await write
    } finally {
      if (this.writes.get(id) === write) this.writes.delete(id)
    }
  }
}
