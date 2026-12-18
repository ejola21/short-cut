import { useEffect, useRef, useState } from 'react'
import { createRoot } from 'react-dom/client'
import type { Deck, Job, Plan, Project, SceneCatalog, WhatifStory, WhatifStoryInput, WhatifTopic } from '@short-cut/schema'
import type { ShortcutBridge } from '../shared/api.ts'
import type { AnalysisSummary, DeckSnapshot, GraphicSelection, GuideState, PlanSnapshot, Settings, UserFontState } from '../shared/workflow.ts'
import { SetupPanel, useSetup } from './setup.tsx'
import { Preferences } from './settings.tsx'
import { Cardnews } from './cardnews.tsx'
import { Whatif } from './whatif.tsx'
import { requestWhatifStory, saveWhatifEdits } from './whatif-workflow.ts'
import { GraphicReel } from './graphic-reel.tsx'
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
  const { setup, setSetup } = useSetup(api)
  const [browsing, setBrowsing] = useState(false)
  const requireSetup = setup && setup.phase !== 'ready'
  const [loadingAgain, setLoadingAgain] = useState(0)
  const backView = useRef<'home' | 'guide'>('home')
  const [view, setView] = useState<'home' | 'settings' | 'guide'>('home')
  const [openWhatsNew, setOpenWhatsNew] = useState(false)
  const [projects, setProjects] = useState<Project[]>([])
  const [settings, setSettings] = useState<Settings>()
  const [fonts, setFonts] = useState<UserFontState>({ files: {}, key: '' })
  const [catalog, setCatalog] = useState(emptyCatalog)
  const [topics, setTopics] = useState<WhatifTopic[]>([])
  const [project, setProject] = useState<Project>()
  const [state, setState] = useState(newGuide('reel'))
  const [progress, setProgress] = useState<Job>()
  const [stills, setStills] = useState<Job>()
  const [video, setVideo] = useState<Job>()
  const [render, setRender] = useState<Job>()
  const [cards, setCards] = useState<Job>()
  const [deck, setDeck] = useState<Deck>()
  const [plan, setPlan] = useState<Plan>()
  const [analysis, setAnalysis] = useState<AnalysisSummary>({})
  const [posters, setPosters] = useState<Record<string, string>>({})
  const [busy, setBusy] = useState(false)
  const operation = useRef(false)
  const retry = useRef<() => void>(() => {})
  const [error, setError] = useState<string>()
  const [consent, setConsent] = useState<{ guide: GuideState; project?: Project }>()
  const consentDialog = useRef<HTMLDialogElement>(null)
  const pendingWhatif = useRef<((provider: 'auto' | 'rules') => void) | undefined>(undefined)
  const busyId = useRef<string | undefined>(undefined)
  const leaving = useRef(false)
  const current = useRef({ project, state })
  current.current = { project, state }

  useEffect(() => window.shortcut.api.onJobUpdate((job) => {
    if (job.id === busyId.current) setProgress(job)
  }), [])
  useEffect(() => {
    if (view !== 'home' || setup?.phase === 'path') return
    let live = true
    const load = async () => {
      try {
        const [list, prefs, scenes, jobs, localFonts] = await Promise.all([
          api.request<Project[]>('GET', '/v1/projects'), api.request<Settings>('GET', '/v1/settings'),
          api.request<SceneCatalog>('GET', '/v1/catalog'), api.request<Job[]>('GET', '/v1/jobs?status=completed'),
          window.shortcut.desktop.userFonts().catch(() => null),
        ])
        if (live) {
          const covers: Record<string, string> = {}
          for (const job of jobs) {
            const image = job.artifacts?.find(({ path }) => /(?:poster\.jpg|한눈에보기\.jpg)$/u.test(path))
            if (image && !covers[job.projectId]) covers[job.projectId] = image.path
          }
          setError(undefined); setPosters(covers); setProjects(list.slice(0, 12)); setSettings(prefs); setCatalog(scenes)
          if (localFonts) setFonts(localFonts)
        }
      } catch (cause) {
        if (live) { retry.current = () => { void load() }; setError(cause instanceof RequestError ? cause.code : 'internal') }
      }
    }
    void load()
    return () => { live = false }
  }, [view, loadingAgain, setup?.phase === 'path'])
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
    void action().catch((cause) => { if (!leaving.current) setError(cause instanceof RequestError ? cause.code : 'internal') })
      .finally(() => { operation.current = false; setBusy(false); busyId.current = undefined; leaving.current = false })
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
      if (guide.kind === 'whatif') { pendingWhatif.current?.(allow ? 'auto' : 'rules'); pendingWhatif.current = undefined }
      else if (guide.kind === 'cardnews') makeCards(project, guide, prefs, allow ? 'auto' : 'rules')
      else if (project) makeReel(project, guide, prefs, allow ? 'auto' : 'rules')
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
    setStills(undefined)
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
  function previewGraphic(scenes: GraphicSelection[], sfx: boolean) {
    task(async () => {
      const record = current.current.project ?? await api.project('reel', ko.graphic)
      setProject(record)
      const { planId, plan: graphicPlan } = await api.request<{ planId: string; plan: Plan }>('POST', api.projectPath(record.id) + '/graphic-plan', { scenes, sfx })
      const guide = { ...current.current.state, planId }
      const result = await startJob(record.id, guide, 'video', 'preview', { planId, mode: 'video' })
      setPlan(graphicPlan)
      setVideo(result.job)
      await save(record.id, { ...result.guide, step: 3 })
    })
  }
  function publishGraphic() {
    if (!project || !state.planId) return
    task(async () => {
      const result = await startJob(project.id, state, 'render', 'render', { planId: state.planId, outputName: ko.graphic })
      setRender(result.job)
      await save(project.id, { ...result.guide, step: 4 })
    })
  }
  function suggestWhatif(draft: string, recent: string[], provider?: 'auto' | 'rules') {
    if (!provider && !settings?.consentAt) {
      pendingWhatif.current = (choice) => suggestWhatif(draft, recent, choice)
      setConsent({ guide: state, project }); return
    }
    task(async () => {
      const { jobId } = await api.request<{ jobId: string }>('POST', '/v1/whatif/topics', { draft, ...(recent.length && { recent }), provider: provider ?? 'auto' })
      const job = await api.wait(jobId, display)
      setTopics(job.topics ?? [])
    })
  }
  function makeWhatif(input: WhatifStoryInput) {
    if (!input.provider && !settings?.consentAt) {
      pendingWhatif.current = (provider) => makeWhatif({ ...input, provider })
      setConsent({ guide: state, project }); return
    }
    task(async () => {
      const record = current.current.project ?? await api.project('reel', input.question.slice(0, 100))
      setProject(record)
      const result = await requestWhatifStory(api, record.id, { ...input, provider: input.provider ?? 'auto' }, display,
        (jobId) => save(record.id, { ...current.current.state, topic: input.question.slice(0, 100), jobs: { compose: jobId } }))
      setPlan(result.plan); setVideo(undefined); setRender(undefined)
      await save(record.id, { ...current.current.state, step: 2, planId: result.job.planId, topic: input.question.slice(0, 100), jobs: { compose: result.job.id } })
    })
  }
  function previewWhatif(story: WhatifStory) {
    if (!project || !plan) return
    task(async () => {
      const { plan: draft, planId } = await saveWhatifEdits(api, project.id, story, plan.source.durationSec)
      setPlan(draft); setVideo(undefined); setRender(undefined)
      const next = { ...state, step: 3, planId, jobs: { compose: state.jobs.compose } }
      const result = await startJob(project.id, next, 'video', 'preview', { planId, mode: 'video' })
      setVideo(result.job)
    })
  }
  function publishWhatif() {
    if (!project || !state.planId || !plan?.whatif) return
    task(async () => {
      setRender(undefined)
      const result = await startJob(project.id, { ...state, step: 4 }, 'render', 'render', {
        planId: state.planId, outputName: safeOutputName(plan.whatif!.question, ko.whatif),
      })
      setRender(result.job)
    })
  }
  async function loadDeck(id: string) {
    const snapshot = await api.request<DeckSnapshot>('GET', api.projectPath(id) + '/decks/latest')
    setDeck(snapshot.deck)
    return snapshot
  }
  async function previewCards(record: Project, guide: GuideState, exportResult = false) {
    const result = await startJob(record.id, guide, 'cards', 'cardnews', {
      deckId: guide.deckId, outputName: safeOutputName(guide.topic || record.title, ko.cardnews), export: exportResult,
    })
    await save(record.id, { ...result.guide, step: exportResult ? 4 : 3 })
    setCards(result.job)
  }
  function makeCards(record: Project | undefined, guide: GuideState, prefs: Settings, provider: 'auto' | 'rules') {
    task(async () => {
      const chosen = record ?? await api.project('cardnews', guide.topic || ko.cardnews)
      setProject(chosen)
      const running = { ...guide, step: 2 }
      await save(chosen.id, running)
      const previous = running.jobs.compose ? await api.currentJob(running.jobs.compose) : undefined
      let ready = running
      if (!running.deckId) {
        let completed: Job
        if (previous?.status === 'completed') completed = previous
        else if (previous?.status === 'working') completed = await api.wait(previous.id, display)
        else {
          const composed = await startJob(chosen.id, running, 'compose', 'compose', {
            target: 'cardnews', provider, ...(guide.template && { templateId: guide.template }),
            brief: { topic: guide.topic || undefined, keyword: guide.keyword || undefined, look: prefs.look, accent: prefs.accent ?? undefined },
          })
          completed = composed.job
          ready = composed.guide
        }
        if (!completed.deckId) throw new RequestError('not_found')
        ready = { ...ready, deckId: completed.deckId }
        await save(chosen.id, ready)
      }
      await loadDeck(chosen.id)
      await previewCards(chosen, ready)
    })
  }
  function startCards() {
    if (!settings) return
    const guide = { ...state, topic: state.topic.trim(), keyword: state.keyword.trim() }
    if (!settings.consentAt) { setConsent({ project, guide }); return }
    makeCards(project, guide, settings, 'auto')
  }
  function handoffToCards() {
    if (!project) return
    const next = { ...newGuide('cardnews'), topic: state.topic || analysis.transcript?.segments[0]?.text.slice(0, 100) || '',
      keyword: state.keyword }
    setCards(undefined); setDeck(undefined)
    task(() => save(project.id, next))
  }
  async function goHome() {
    if (busy) {
      if (!window.confirm(ko.leaveConfirm)) return
      leaving.current = true
      const id = busyId.current
      if (id) await api.request('POST', `/v1/jobs/${id}/cancel`, {}).catch(() => undefined)
      // 다시 열었을 때 자동으로 만들기를 다시 시작하지 않도록 입력 단계로 되돌린다.
      const making = state.kind === 'reel' ? state.step === 4 : state.kind === 'cardnews' && state.step === 2
      if (project && making) await api.saveGuide(project.id, { ...state, step: state.step - 1 }).catch(() => undefined)
    }
    setOpenWhatsNew(false); setError(undefined); setView('home')
  }
  function newProject(kind: GuideState['kind']) {
    setProject(undefined); setStills(undefined); setVideo(undefined); setRender(undefined); setCards(undefined); setDeck(undefined); setPlan(undefined); setProgress(undefined); setError(undefined); setTopics([]); setState(newGuide(kind)); setView('guide')
  }
  function resume(record: Project) {
    task(async () => {
      const loaded = await api.request<GuideState | null>('GET', api.projectPath(record.id) + '/ui-state')
      const savedGraphic = (loaded?.kind === 'graphic' || loaded?.kind === 'whatif') && loaded.planId
        ? await api.request<PlanSnapshot>('GET', api.projectPath(record.id) + '/plans/latest') : undefined
      setPlan(savedGraphic?.plan)
      setProject(record); setState(loaded ?? newGuide(record.kind)); setView('guide'); setStills(undefined)
      setCards(undefined); setDeck(undefined); setRender(undefined); setVideo(undefined)
      if (loaded?.kind === 'whatif') {
        if (loaded.jobs.compose && !loaded.planId) {
          const job = await api.currentJob(loaded.jobs.compose)
          const done = job.status === 'working' ? await api.wait(job.id, display) : job
          if (done.status === 'completed' && done.planId) {
            const snapshot = await api.request<PlanSnapshot>('GET', api.projectPath(record.id) + '/plans/latest')
            setPlan(snapshot.plan)
            await save(record.id, { ...loaded, planId: done.planId, step: 2 })
          }
        }
        for (const slot of ['video', 'render'] as const) {
          if (!loaded.jobs[slot]) continue
          const job = await api.currentJob(loaded.jobs[slot]!)
          const done = job.status === 'working' ? await api.wait(job.id, display) : job
          if (done.status === 'completed') { if (slot === 'video') setVideo(done); else setRender(done) }
        }
      }
      if (loaded?.kind === 'graphic') {
        if (loaded.jobs.video) {
          const job = await api.currentJob(loaded.jobs.video)
          setVideo(job.status === 'working' ? await api.wait(job.id, display) : job)
        }
        if (loaded.jobs.render) {
          const job = await api.currentJob(loaded.jobs.render)
          const done = job.status === 'working' ? await api.wait(job.id, display) : job
          if (done.status === 'completed') {
            setRender(done)
            if (loaded.step === 3) await save(record.id, { ...loaded, step: 4 })
          }
        }
      }
      if (loaded?.kind === 'cardnews') {
        if (loaded.deckId) await loadDeck(record.id)
        if (loaded.jobs.cards) {
          const job = await api.currentJob(loaded.jobs.cards)
          const finished = job.status === 'working' ? await api.wait(job.id, display) : job
          if (finished.status === 'completed') {
            setCards(finished)
            const step = finished.input.export === true ? 4 : 3
            if (loaded.step !== step) await save(record.id, { ...loaded, step })
          }
        }
      }
      if (loaded?.kind === 'reel' && loaded.step >= 5) {
        if (loaded.planId) await loadReview(record.id)
        if (loaded.jobs.stills) {
          const job = await api.currentJob(loaded.jobs.stills)
          setStills(job.status === 'working' ? await api.wait(job.id, display) : job)
        }
        if (loaded.jobs.video) {
          const job = await api.currentJob(loaded.jobs.video)
          setVideo(job.status === 'working' ? await api.wait(job.id, display) : job)
        }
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
    if (view === 'guide' && state.kind === 'reel' && state.step === 5 && project && state.planId &&
        stills?.status === 'completed' && !busy && !error && (stills.fontKey ?? '') !== fonts.key) {
      task(() => refreshReel(project, state))
    }
  }, [view, state, project, stills, busy, error, fonts.key])
  useEffect(() => {
    if (view === 'guide' && state.kind === 'cardnews' && state.step === 2 && project && settings && !busy && !error && !consent) {
      makeCards(project, state, settings, settings.consentAt ? 'auto' : 'rules')
      return
    }
    if (view !== 'guide' || state.step !== 4 || state.kind !== 'reel' || !project || !settings || busy || error || consent) return
    if (state.choices.auto && !settings.consentAt && !state.jobs.compose) setConsent({ project, guide: state })
    else makeReel(project, state, settings, settings.consentAt ? 'auto' : 'rules')
  })
  const message = error && (ko.errors[error as keyof typeof ko.errors] ?? ko.errors.internal)
  return <div onDragOver={(event) => event.preventDefault()} onDrop={(event) => event.preventDefault()}>
    <header><nav><div className="row"><strong className="brand">{ko.app}</strong>
      <button className="home-link" aria-current={view === 'home' ? 'page' : undefined} onClick={() => void goHome()}>
        <svg aria-hidden="true" viewBox="0 0 24 24" width="18" height="18"><path d="M3 11.5 12 4l9 7.5M5.5 9.5V20h5v-6h3v6h5V9.5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/></svg>
        {ko.home}</button></div>
      <button disabled={busy} onClick={() => {
        if (view === 'settings') setView(backView.current)
        else { backView.current = view; setOpenWhatsNew(false); setView('settings') }
      }}>{view === 'settings' ? ko.back : ko.settings}</button></nav></header>
    <main>{message && <div className="error row" role="alert"><span>{message}</span><button onClick={() => retry.current()}>{ko.retry}</button>
      {error === 'runtime_missing' && <button onClick={() => { backView.current = view === 'guide' ? 'guide' : 'home'; setView('settings') }}>{ko.settings}</button>}</div>}
      {view === 'home' && requireSetup && (!browsing || setup.phase === 'path')
      ? <SetupPanel api={api} status={setup} change={(next) => { if (setup.phase === 'path' && next.phase !== 'path') setLoadingAgain((value) => value + 1); setSetup(next) }}
        browse={() => setBrowsing(true)}/>
      : view === 'home' ? <section>
        {settings?.showRelease020 && <aside className="release-banner row">
          <p>{ko.releaseBanner} <a href="#whats-new" onClick={(event) => {
            event.preventDefault()
            backView.current = 'home'; setOpenWhatsNew(true); setView('settings')
          }}>{ko.releaseLink}</a></p>
          <button disabled={busy} onClick={() => task(async () => {
            setSettings(await api.request('PUT', '/v1/settings', { showRelease020: false }))
          })}>{ko.close}</button>
        </aside>}
        <h1>{ko.homeTitle}</h1><p>{ko.productIntro}</p><div className="grid">
        {requireSetup && <button onClick={() => setBrowsing(false)}>{ko.setupTitle}</button>}
        <button className="tile" disabled={!settings || requireSetup} onClick={() => newProject('reel')}><strong>{ko.reel}</strong><small>{ko.reelHint}</small></button>
        <button className="tile" disabled={!settings} onClick={() => newProject('graphic')}><strong>{ko.graphic}</strong><small>{ko.graphicHint}</small></button>
        <button className="tile" disabled={!settings} onClick={() => newProject('cardnews')}><strong>{ko.cardnews}</strong><small>{ko.cardHint}</small></button>
        <button className="tile" disabled={!settings} onClick={() => newProject('whatif')}><span className="new-feature">{ko.newFeature}</span><strong>{ko.whatif}</strong><small>{ko.whatifHint}</small></button>
        <button className="tile" disabled><strong>{ko.overseas}</strong><small>{ko.comingSoon}</small></button>
      </div><div className="panel stack"><h2>{ko.recent}</h2>{projects.length ? projects.map((record) =>
        <button className="tile" disabled={busy} key={record.id} onClick={() => resume(record)}>
          {posters[record.id] && <img className="recent-cover" alt="" src={window.shortcut.media.url(posters[record.id])}/>}
          {record.title}<small>{new Date(record.updatedAt).toLocaleDateString('ko-KR')}</small></button>) : <p>{ko.noRecent}</p>}</div></section>
      : view === 'settings' ? settings
        ? <Preferences value={settings} catalog={catalog} api={api} busy={busy} openWhatsNew={openWhatsNew} fonts={fonts} setFonts={setFonts}
          change={(patch) => task(async () => {
            setSettings(await api.request('PUT', '/v1/settings', patch))
            if (patch.model) { setBrowsing(false); setView('home') }
          })}
          setKey={(id, key, changed) => {
            // 키를 재시도 콜백이나 화면 상태에 보관하지 않는다.
            setError(undefined)
            void api.request('PUT', `/v1/secrets/${id}`, { key }).then(changed).catch((cause) => {
              retry.current = () => setError(undefined)
              setError(cause instanceof RequestError ? cause.code : 'internal')
            })
          }}/>
        : <p>{ko.loading}</p>
      : <><StepBar labels={state.kind === 'whatif' ? ko.whatifSteps : state.kind === 'graphic' ? ko.graphicSteps : state.kind === 'reel' ? ko.reelSteps : ko.cardSteps} step={state.step}/>
        {state.kind === 'whatif' ? <Whatif step={state.step} catalog={catalog} plan={plan} topics={topics}
          busy={busy} progress={progress} preview={video} final={render} onTopics={suggestWhatif} onStory={makeWhatif}
          onPreview={previewWhatif} onMake={publishWhatif} onAgain={() => newProject('whatif')}
          onStep={(step) => { const next = { ...state, step }; if (project) task(() => save(project.id, next)); else setState(next) }}/>
          : state.kind === 'graphic' ? <GraphicReel step={state.step} catalog={catalog} plan={plan} sfxDefault={settings?.sfx ?? true}
          busy={busy} progress={progress} preview={video} final={render} onPreview={previewGraphic} onMake={publishGraphic}
          onAgain={() => newProject('graphic')} onStep={(step) => {
            const next = { ...state, step }
            if (project) task(() => save(project.id, next))
            else setState(next)
          }}/>
          : state.kind === 'reel' ? state.step === 6
          ? render ? <ReelDone job={render} again={() => newProject('reel')} cardnews={handoffToCards}/> : <Progress job={progress}/>
          : state.step === 5 && plan && project
            ? <ReelReview plan={plan} analysis={analysis} catalog={catalog} stills={stills} video={video} busy={busy}
              showScenes={!state.choices.auto} onPreview={openQuickPreview}
              onRefreshStills={() => task(() => refreshReel(project, state))} onPublish={publishReel}
              onPlan={(draft) => task(() => refreshReel(project, state, draft))}
              onReframe={(enabled) => task(async () => {
                const result = await startJob(project.id, state, 'reframe', 'analyze', { steps: ['reframe'], reframe: enabled })
                await refreshReel(project, result.guide)
              })}
              onCaptions={(segments) => task(async () => {
                await api.request('PUT', api.projectPath(project.id) + '/transcript', { segments })
                await refreshReel(project, state)
              })}
              onCuts={(restored) => task(async () => {
                if (!analysis.cuts) throw new RequestError('not_found')
                const cuts = withRestoredCuts(analysis.cuts, restored)
                const result = await startJob(project.id, state, 'recut', 'analyze', {
                  steps: ['apply_cuts', 'track', 'reframe'], cutListOverride: cuts, reframe: analysis.reframe?.reason !== 'disabled',
                })
                await refreshReel(project, result.guide, planAfterRecut(plan, analysis.cuts, cuts))
              })}/>
            : <Reels state={state} onChange={setState} selectVideo={chooseVideo}
              onNext={() => project && task(() => save(project.id, { ...state, step: 3 }))} onMake={startMake}
              progress={progress} stills={stills} busy={busy}/> : <Cardnews state={state} catalog={catalog} busy={busy} fromReel={project?.kind === 'reel'}
              deck={deck} cards={cards} progress={progress} onChange={setState} onMake={startCards}
              onSave={(draft) => project && task(async () => {
                const { id } = await api.request<{ id: string }>('POST', api.projectPath(project.id) + '/decks', draft)
                const next = { ...state, deckId: id }
                await loadDeck(project.id)
                await previewCards(project, next)
              })}
              onPublish={() => project && task(() => previewCards(project, state, true))}
              again={() => newProject('cardnews')}/>}</>}
      <dialog ref={consentDialog} onCancel={() => setConsent(undefined)}><section><h2>{consent?.guide.kind === 'whatif' ? ko.whatifCopy.consentTitle : ko.consentTitle}</h2><p>{consent?.guide.kind === 'whatif' ? ko.whatifCopy.consentBody : ko.consentBody}</p>
        <div className="row"><button className="primary" onClick={() => void consentChoice(true)}>{ko.allow}</button>
          <button onClick={() => void consentChoice(false)}>{ko.local}</button><button onClick={() => setConsent(undefined)}>{ko.cancel}</button></div></section></dialog>
    </main>
  </div>
}
document.title = ko.app
createRoot(document.getElementById('root')!).render(<App/>)
