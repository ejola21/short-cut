import { useEffect, useState } from 'react'
import { createRoot } from 'react-dom/client'
import type { Project } from '@short-cut/schema'
import type { ShortcutBridge } from '../shared/api.ts'
import { ko } from './strings.ko.ts'
import './theme.css'

declare global { interface Window { shortcut: ShortcutBridge } }

export function StepBar({ labels, step }: { labels: readonly string[]; step: number }) {
  return <ol className="steps" aria-label={ko.stepLabel}>{labels.map((label, index) =>
    <li key={label} aria-current={index + 1 === step ? 'step' : undefined}>{index + 1}. {label}</li>)}</ol>
}
export function App() {
  const [view, setView] = useState<'home' | 'settings' | 'reel' | 'cardnews'>('home')
  const [projects, setProjects] = useState<Project[]>([])
  const [failed, setFailed] = useState(false)
  useEffect(() => {
    if (view !== 'home') return
    let live = true
    void window.shortcut.api.request('GET', '/v1/projects').then(({ body, status }) => {
      if (!live) return
      if (status === 200) setProjects((body as Project[]).slice(0, 12))
      else setFailed(true)
    }).catch(() => { if (live) setFailed(true) })
    return () => { live = false }
  }, [view])
  return <><header><nav><button className="brand" onClick={() => setView('home')}>{ko.app}</button>
    <button onClick={() => setView('settings')}>{ko.settings}</button></nav></header>
    <main>{failed && <p className="error" role="alert">{ko.errors.internal}</p>}
      {view === 'home' ? <section><h1>{ko.homeTitle}</h1><div className="grid">
        <button className="tile" onClick={() => setView('reel')}><strong>{ko.reel}</strong><small>{ko.reelHint}</small></button>
        <button className="tile" onClick={() => setView('cardnews')}><strong>{ko.cardnews}</strong><small>{ko.cardHint}</small></button>
      </div><div className="panel stack"><h2>{ko.recent}</h2>{projects.length ? projects.map((project) =>
        <button className="tile" key={project.id} onClick={() => setView(project.kind)}>
          {project.title}<small>{new Date(project.updatedAt).toLocaleDateString('ko-KR')}</small></button>) : <p>{ko.noRecent}</p>}</div></section>
      : view === 'settings' ? <section className="panel"><h1>{ko.settings}</h1><p>{ko.settingsIntro}</p></section>
      : <section><StepBar labels={view === 'reel' ? ko.reelSteps : ko.cardSteps} step={1}/><h1>{view === 'reel' ? ko.videoTitle : ko.cardTopic}</h1></section>}
    </main></>
}
createRoot(document.getElementById('root')!).render(<App/>)
