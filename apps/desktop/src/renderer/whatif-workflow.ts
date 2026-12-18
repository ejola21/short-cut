import type { Job, Plan, WhatifStory, WhatifStoryInput } from '@short-cut/schema'
import type { PlanSnapshot } from '../shared/workflow.ts'
import { RequestError } from './workflow.ts'
import type { WorkflowApi } from './workflow.ts'

export async function requestWhatifStory(api: WorkflowApi, projectId: string, input: WhatifStoryInput,
  display: (job: Job) => void, started: (jobId: string) => Promise<void>) {
  const { jobId } = await api.request<{ jobId: string }>('POST', api.projectPath(projectId) + '/whatif-story', input)
  display(await api.currentJob(jobId))
  await started(jobId)
  const job = await api.wait(jobId, display)
  if (!job.planId) throw new RequestError('not_found')
  const snapshot = await api.request<PlanSnapshot>('GET', api.projectPath(projectId) + '/plans/latest')
  return { job, plan: snapshot.plan }
}
export async function saveWhatifEdits(api: WorkflowApi, projectId: string, story: WhatifStory, seconds: number) {
  const { plan: draft } = await api.request<{ plan: Plan }>('POST', api.projectPath(projectId) + '/whatif-validate', { story, seconds })
  const { id: planId } = await api.request<{ id: string }>('POST', api.projectPath(projectId) + '/plans', draft)
  return { plan: draft, planId }
}
