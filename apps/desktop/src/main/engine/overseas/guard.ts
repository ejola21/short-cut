import type { JobStart, RightsCheckResult } from '@short-cut/schema'
import { readJson, writeJson } from '../files.ts'
import { readPlan } from '../render/plans.ts'
import type { Store } from '../store.ts'
import { requireRights, rightsFile, withRightsWrite } from './rights.ts'

export async function beginRightsCheck(store: Store, projectId: string, jobId: string) {
  await store.markOverseas(projectId)
  const file = rightsFile(store.paths, projectId)
  await withRightsWrite(file.file, async () => {
    const previous = await readJson<RightsCheckResult>(file)
    await writeJson(file, { ...previous, allowed: false, pendingJobId: jobId, reason: '권리 확인 중이에요.' })
  })
}
export async function guardOverseasJob(store: Store, job: JobStart) {
  if (!['narrate', 'analyze', 'compose', 'overseas-script', 'preview', 'render', 'cardnews'].includes(job.type)) return
  const project = store.getProject(job.projectId)
  let overseas = ['overseas-script', 'narrate'].includes(job.type) || project.flow === 'overseas'
  if (!overseas && ['preview', 'render'].includes(job.type)) {
    const raw = typeof job.input.planId === 'string' ? (await readPlan(store.paths, project.id, job.input.planId)).plan : job.input.plan
    overseas = (raw as { source?: { kind?: string } } | undefined)?.source?.kind === 'overseas'
  }
  if (overseas) await requireRights(store.paths, project.id)
}
