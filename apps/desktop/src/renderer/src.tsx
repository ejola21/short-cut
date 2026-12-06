import { useEffect, useRef, useState } from 'react'
import { createRoot } from 'react-dom/client'
import type { Job, Plan, Project, SceneCatalog } from '@short-cut/schema'
import type { ShortcutBridge } from '../shared/api.ts'
import type { AnalysisSummary, GuideState, PlanSnapshot, Settings } from '../shared/workflow.ts'
import { ReelDone, ReelReview } from './reel-review.tsx'
import { Reels, Progress } from './reels.tsx'
import { ko } from './strings.ko.ts'
import { createReelPreview, newGuide, planAfterRecut, RequestError, safeOutputName, withRestoredCuts, workflowApi } from './workflow.ts'
import './theme.css'

declare global { interface Window { shortcut: ShortcutBridge } }

export function StepBar({ labels, step }: { labels: readonly string[]; step: number }) {
  return <ol className="steps" aria-label={ko.stepLabel}>{labels.map((label, index) =>
    <li key={label} aria-current={index + 1 === step ? 'step' : undefined}>{index + 1}. {label}</li>)}</ol>
}

const api = workflowApi(window.shortcut)
const emptyCatalog: SceneCatalog = { schemaVersion: 1, scenes: [], looks: [] }
export function App() {
  const [view, setView] = useState<'home' | 'settings' | 'guide'>('home')
  const [projects, setProjects] = useState<Project[]>([])
  const [settings, setSettings] = useState<Settings>()
  const [catalog, setCatalog] = useState(emptyCatalog)
  const [project, setProject] = useState<Project>()
  const [state, setState] = useState(newGuide('reel'))
  const [progress, setProgress] = useState<Job>()
  const [stills, setStills] = useState<Job>()
  const [video, setVideo] = useState<Job>()
  const [render, setRender] = useState<Job>()
  const [plan, setPlan] = useState<Plan>()
  const [analysis, setAnalysis] = useState<AnalysisSummary>({})
  const [posters, setPosters] = useState<Record<string, string>>({})
  const [busy, setBusy] = useState(false)
  const operation = useRef(false)
  const retry = useRef<() => void>(() => {})
  const [error, setError] = useState<string>()
  const [consent, setConsent] = useState<{ guide: GuideState; project: Project }>()
  const consentDialog = useRef<HTMLDialogElement>(null)
  const busyId = useRef<string | undefined>(undefined)
  const current = useRef({ project, state })
  current.current = { project, state }

  useEffect(() => window.shortcut.api.onJobUpdate((job) => {
    if (job.id === busyId.current) setProgress(job)
  }), [])
  useEffect(() => {
    if (view !== 'home') return
    let live = true
    const load = async () => {
      try {
        const [list, prefs, scenes, jobs] = await Promise.all([
          api.request<Project[]>('GET', '/v1/projects'), api.request<Settings>('GET', '/v1/settings'),
          api.request<SceneCatalog>('GET', '/v1/catalog'), api.request<Job[]>('GET', '/v1/jobs?status=completed'),
        ])
        if (live) {
          const covers: Record<string, string> = {}
          for (const job of jobs) {
            const image = job.artifacts?.find(({ path }) => /(?:poster\.jpg|한눈에보기\.jpg)$/u.test(path))
            if (image && !covers[job.projectId]) covers[job.projectId] = image.path
          }
          setPosters(covers); setProjects(list.slice(0, 12)); setSettings(prefs); setCatalog(scenes)
        }
      } catch (cause) {
        if (live) { retry.current = () => { void load() }; setError(cause instanceof RequestError ? cause.code : 'internal') }
      }
    }
    void load()
    return () => { live = false }
  }, [view])
  useEffect(() => {
    if (consent) consentDialog.current?.showModal()
    else consentDialog.current?.close()
  }, [consent])
  function task(action: () => Promise<void>) {
    if (operation.current) return
    retry.current = () => task(action)
    operation.current = true
    setBusy(true)
    setError(undefined)
    void action().catch((cause) => setError(cause instanceof RequestError ? cause.code : 'internal'))
      .finally(() => { operation.current = false; setBusy(false); busyId.current = undefined })
  }
  async function save(id: string, next: GuideState) {
    await api.saveGuide(id, next)
    setState(next)
  }
  function display(job: Job) { busyId.current = job.id; setProgress(job) }
  function chooseVideo(path?: string) {
    task(async () => {
      const file = path ?? await window.shortcut.desktop.choose('video')
      if (!file) return
      if (!settings) throw new RequestError('internal')
      const title = file.split(/[\\/]/u).at(-1)?.replace(/\.[^.]+$/u, '').slice(0, 100) || ko.defaultName
      const created = await api.project('reel', title, file)
      setProject(created)
      // 단계 저장이 시작 작업을 지연시키지 않는다.
      const job = await api.start(created.id, 'analyze', { model: settings.model })
      const guide = { ...newGuide('reel'), step: 2, jobs: { analysis: job.id } }
      display(job)
      await save(created.id, guide)
    })
  }
  function makeReel(record: Project, guide: GuideState, prefs: Settings, provider?: 'auto' | 'rules') {
    task(async () => {
      const running = { ...(current.current.project?.id === record.id && current.current.state.step === 4 ? current.current.state : guide), step: 4 }
      await save(record.id, running)
      const result = await createReelPreview(api, record.id, running, prefs, catalog, display, (next) => save(record.id, next), provider)
      setStills(result.stills)
      await loadReview(record.id)
    })
  }
  function startMake(clearKeyword = false) {
    if (!project || !settings) return
    const guide = { ...state, keyword: clearKeyword ? '' : state.keyword.trim(), topic: state.topic.trim() }
    if (guide.choices.auto && !settings.consentAt) { setConsent({ guide, project }); return }
    makeReel(project, guide, settings)
  }
  async function consentChoice(allow: boolean) {
    if (!consent || !settings) return
    const { project, guide } = consent
    try {
      const prefs = allow ? await api.request<Settings>('PUT', '/v1/settings', { consentAt: 'accepted' }) : settings
      setSettings(prefs)
      setConsent(undefined)
      makeReel(project, guide, prefs, allow ? 'auto' : 'rules')
    } catch (cause) { setError(cause instanceof RequestError ? cause.code : 'internal'); setConsent(undefined) }
  }
  async function loadReview(id: string) {
    const [snapshot, data] = await Promise.all([
      api.request<PlanSnapshot>('GET', api.projectPath(id) + '/plans/latest'),
      api.request<AnalysisSummary>('GET', api.projectPath(id) + '/analysis'),
    ])
    setPlan(snapshot.plan)
    setAnalysis(data)
  }
  async function startJob(id: string, guide: GuideState, slot: keyof GuideState['jobs'], type: Job['type'], input: Record<string, unknown>) {
    const job = await api.start(id, type, input)
    const active = { ...guide, jobs: { ...guide.jobs, [slot]: job.id } }
    display(job)
    await save(id, active)
    return { job: await api.wait(job.id, display), guide: active }
  }
  async function refreshReel(record: Project, guide: GuideState, revised?: Plan) {
    const next = { ...guide, jobs: { ...guide.jobs, video: undefined, stills: undefined } }
    setVideo(undefined)
    if (revised) {
      next.planId = (await api.request<{ id: string }>('POST', api.projectPath(record.id) + '/plans', revised)).id
    }
    await save(record.id, next)
    const result = await startJob(record.id, next, 'stills', 'preview', { mode: 'stills', planId: next.planId })
    await loadReview(record.id)
    setStills(result.job)
  }
  function openQuickPreview() {
    if (project && state.planId) task(async () => {
      const result = await startJob(project.id, state, 'video', 'preview', { mode: 'video', planId: state.planId })
      setVideo(result.job)
    })
  }
  function publishReel() {
    if (project && state.planId) task(async () => {
      const producing = { ...state, step: 6 }
      const result = await startJob(project.id, producing, 'render', 'render', {
        planId: state.planId, outputName: safeOutputName(state.topic || project.title, ko.reel),
      })
      setRender(result.job)
    })
  }
  function newProject(kind: GuideState['kind']) {
    setProject(undefined); setStills(undefined); setVideo(undefined); setRender(undefined); setPlan(undefined); setProgress(undefined); setError(undefined); setState(newGuide(kind)); setView('guide')
  }
  function resume(record: Project) {
    task(async () => {
      const loaded = await api.request<GuideState | null>('GET', api.projectPath(record.id) + '/ui-state')
      setProject(record); setState(loaded ?? newGuide(record.kind)); setView('guide'); setStills(undefined)
      if (loaded?.kind === 'reel' && loaded.step >= 5) {
        if (loaded.planId) await loadReview(record.id)
        if (loaded.jobs.stills) setStills(await api.currentJob(loaded.jobs.stills))
        if (loaded.jobs.video) setVideo(await api.currentJob(loaded.jobs.video))
        if (loaded.jobs.render) {
          const active = await api.currentJob(loaded.jobs.render)
          if (active.status === 'working') setRender(await api.wait(active.id, display))
          else if (active.status === 'completed') setRender(active)
          else await save(record.id, { ...loaded, step: 5 })
        }
      }
    })
  }
  useEffect(() => {
    if (view !== 'guide' || state.step !== 4 || state.kind !== 'reel' || !project || !settings || busy || error || consent) return
    if (state.choices.auto && !settings.consentAt && !state.jobs.compose) setConsent({ project, guide: state })
    else makeReel(project, state, settings, settings.consentAt ? 'auto' : 'rules')
  })
  const message = error && (ko.errors[error as keyof typeof ko.errors] ?? ko.errors.internal)
  return <div onDragOver={(event) => event.preventDefault()} onDrop={(event) => event.preventDefault()}>
    <header><nav><button className="brand" aria-label={ko.home} disabled={busy} onClick={() => { setView('home'); setError(undefined) }}>{ko.app}</button>
      <button disabled={busy} onClick={() => setView(view === 'settings' && project ? 'guide' : 'settings')}>{view === 'settings' && project ? ko.back : ko.settings}</button></nav></header>
    <main>{message && <div className="error row" role="alert"><span>{message}</span><button onClick={() => retry.current()}>{ko.retry}</button>
      {error === 'runtime_missing' && <button onClick={() => setView('settings')}>{ko.settings}</button>}</div>}
      {view === 'home' ? <section><h1>{ko.homeTitle}</h1><div className="grid">
        <button className="tile" disabled={!settings} onClick={() => newProject('reel')}><strong>{ko.reel}</strong><small>{ko.reelHint}</small></button>
        <button className="tile" disabled={!settings} onClick={() => newProject('cardnews')}><strong>{ko.cardnews}</strong><small>{ko.cardHint}</small></button>
      </div><div className="panel stack"><h2>{ko.recent}</h2>{projects.length ? projects.map((record) =>
        <button className="tile" disabled={busy} key={record.id} onClick={() => resume(record)}>
          {posters[record.id] && <img className="recent-cover" alt="" src={window.shortcut.media.url(posters[record.id])}/>}
          {record.title}<small>{new Date(record.updatedAt).toLocaleDateString('ko-KR')}</small></button>) : <p>{ko.noRecent}</p>}</div></section>
      : view === 'settings' ? <section className="panel"><h1>{ko.settings}</h1><p>{ko.settingsIntro}</p></section>
      : <><StepBar labels={state.kind === 'reel' ? ko.reelSteps : ko.cardSteps} step={state.step}/>
        {state.kind === 'reel' ? state.step === 6
          ? render ? <ReelDone job={render} again={() => newProject('reel')} cardnews={() => newProject('cardnews')}/> : <Progress job={progress}/>
          : state.step === 5 && plan && project
            ? <ReelReview plan={plan} analysis={analysis} catalog={catalog} stills={stills} video={video} busy={busy}
              showScenes={!state.choices.auto} onPreview={openQuickPreview} onPublish={publishReel}
              onPlan={(draft) => task(() => refreshReel(project, state, draft))}
              onCaptions={(segments) => task(async () => {
                await api.request('PUT', api.projectPath(project.id) + '/transcript', { segments })
                await refreshReel(project, state)
              })}
              onCuts={(restored) => task(async () => {
                if (!analysis.cuts) throw new RequestError('not_found')
                const cuts = withRestoredCuts(analysis.cuts, restored)
                const result = await startJob(project.id, state, 'recut', 'analyze', {
                  steps: ['apply_cuts', 'track'], cutListOverride: cuts,
                })
                await refreshReel(project, result.guide, planAfterRecut(plan, analysis.cuts, cuts))
              })}/>
            : <Reels state={state} onChange={setState} selectVideo={chooseVideo}
              onNext={() => project && task(() => save(project.id, { ...state, step: 3 }))} onMake={startMake}
              progress={progress} stills={stills} busy={busy}/> : <section><h1>{ko.cardTopic}</h1></section>}</>}
      <dialog ref={consentDialog} onCancel={() => setConsent(undefined)}><section><h2>{ko.consentTitle}</h2><p>{ko.consentBody}</p>
        <div className="row"><button className="primary" onClick={() => void consentChoice(true)}>{ko.allow}</button>
          <button onClick={() => void consentChoice(false)}>{ko.local}</button><button onClick={() => setConsent(undefined)}>{ko.cancel}</button></div></section></dialog>
    </main>
  </div>
}
createRoot(document.getElementById('root')!).render(<App/>)
