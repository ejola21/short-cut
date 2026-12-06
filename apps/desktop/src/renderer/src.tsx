import { useEffect, useRef, useState } from 'react'
import { createRoot } from 'react-dom/client'
import type { Artifact, ErrorBody, Health, Job, JobResult, JobStart, Project, ProjectCreate } from '@short-cut/schema'
import type { ShortcutApi } from '../shared/api.ts'

declare global {
  interface Window {
    shortcut: { api: ShortcutApi }
  }
}

async function request<T>(method: string, path: string, body?: unknown): Promise<T> {
  const response = await window.shortcut.api.request(method, path, body)
  if (response.status >= 400) {
    throw new Error((response.body as Partial<ErrorBody>).error?.message ?? '엔진 요청이 실패했습니다.')
  }
  return response.body as T
}

function message(error: unknown) {
  return error instanceof Error ? error.message : '엔진과 통신하지 못했습니다.'
}

function App() {
  const [health, setHealth] = useState<Health>()
  const [job, setJob] = useState<Job>()
  const [artifacts, setArtifacts] = useState<Artifact[]>()
  const [error, setError] = useState<string>()
  const [busy, setBusy] = useState(false)
  const projectId = useRef<string | undefined>(undefined)
  const active = job?.status === 'working' || job?.status === 'input_required'
  const jobId = job?.id
  const status = job?.status

  useEffect(() => {
    void request<Health>('GET', '/v1/health').then(setHealth, (failure) => setError(message(failure)))
    return window.shortcut.api.onJobUpdate((update) => {
      setJob((current) => current?.id === update.id ? update : current)
    })
  }, [])

  useEffect(() => {
    if (!jobId || status !== 'completed') return
    let cancelled = false
    void request<JobResult>('GET', `/v1/jobs/${jobId}/result`).then((result) => {
      if (!cancelled) setArtifacts(result.artifacts)
    }, (failure) => {
      if (!cancelled) setError(message(failure))
    })
    return () => { cancelled = true }
  }, [jobId, status])

  async function start() {
    setBusy(true)
    setError(undefined)
    setArtifacts(undefined)
    try {
      const project: ProjectCreate = { kind: 'reel', title: '엔진 자체 점검' }
      projectId.current ??= (await request<Project>('POST', '/v1/projects', project)).id
      const input: JobStart = { projectId: projectId.current, type: 'selftest', input: {} }
      const created = await request<Job>('POST', '/v1/jobs', input)
      setJob(created)
      const current = await request<Job>('GET', `/v1/jobs/${created.id}`)
      setJob((previous) => previous?.id === current.id && previous.updatedAt <= current.updatedAt ? current : previous)
    } catch (failure) {
      setError(message(failure))
    } finally {
      setBusy(false)
    }
  }

  async function cancel() {
    if (!jobId) return
    setBusy(true)
    setError(undefined)
    try {
      await request<Job>('POST', `/v1/jobs/${jobId}/cancel`)
    } catch (failure) {
      setError(message(failure))
    } finally {
      setBusy(false)
    }
  }

  const runtimeLabels = { ready: '준비됨', missing: '설치되지 않음', installing: '설치 중' }

  return (
    <main>
      <h1>short-cut</h1>
      <p>{health ? `엔진 연결됨 · FFmpeg ${runtimeLabels[health.runtime.tools.ffmpeg]} · 받아쓰기 ${runtimeLabels[health.runtime.tools.whisper]}` : '엔진 준비 중'}</p>
      <button type="button" disabled={!health || busy || active} onClick={() => { void start() }}>자체 점검 시작</button>
      {active && <button type="button" disabled={busy} onClick={() => { void cancel() }}>취소</button>}
      {job && (
        <section aria-label="자체 점검 상태">
          <p role="status">{job.progress.message}</p>
          <progress aria-label="작업 진행률" value={job.progress.percent ?? undefined} max={100} />
          {job.progress.percent !== null && <span> {job.progress.percent}%</span>}
          {job.error && <p role="alert">{job.error.message}</p>}
        </section>
      )}
      {!!artifacts?.length && (
        <ul aria-label="작업 결과">
          {artifacts.map((artifact) => <li key={artifact.path}>{artifact.label} ({artifact.bytes}바이트)</li>)}
        </ul>
      )}
      {error && <p role="alert">{error}</p>}
    </main>
  )
}

createRoot(document.getElementById('root')!).render(<App />)
