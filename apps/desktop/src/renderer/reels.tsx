import { useState } from 'react'
import type { Job } from '@short-cut/schema'
import type { GuideState } from '../shared/workflow.ts'
import { ko } from './strings.ko.ts'

export function Progress({ job }: { job?: Job }) {
  const stage = job?.progress.stage as keyof typeof ko.stages | undefined
  return <section className="panel"><h1>{ko.working}</h1>
    <progress max={100} value={job?.progress.percent ?? undefined} aria-label={ko.working}/>
    <p role="status">{(stage && ko.stages[stage]) || ko.waiting}</p>
  </section>
}
export function Reels({ state, onChange, selectVideo, onNext, onMake, progress, stills, busy }:
  { state: GuideState; onChange: (value: GuideState) => void; selectVideo: (path?: string) => void;
    onNext: () => void; onMake: (clearKeyword?: boolean) => void; progress?: Job; stills?: Job; busy: boolean }) {
  const [hover, setHover] = useState(false)
  if (state.step === 1) return <section><h1>{ko.videoTitle}</h1><div className="panel drop" data-hover={hover}
    onDragOver={(event) => { event.preventDefault(); if (!busy) setHover(true) }}
    onDragLeave={() => setHover(false)}
    onDrop={(event) => { event.preventDefault(); setHover(false); const file = event.dataTransfer.files.item(0)
      if (file && !busy) { const path = window.shortcut.desktop.filePath(file); if (path) selectVideo(path) } }}>
    <p>{ko.dragHint}</p><button className="primary" disabled={busy} onClick={() => selectVideo()}>{busy ? ko.busyVideo : ko.selectVideo}</button>
  </div></section>
  if (state.step === 2) {
    const chosen = [state.choices.cut ? 0 : 1, state.choices.auto ? 0 : 1, ['auto', 'bottom', 'top'].indexOf(state.choices.position), state.choices.full ? 0 : 1]
    function select(question: number, option: number) {
      const choices = { ...state.choices }
      if (question === 0) choices.cut = option === 0
      else if (question === 1) choices.auto = option === 0
      else if (question === 2) choices.position = (['auto', 'bottom', 'top'] as const)[option]
      else choices.full = option === 0
      onChange({ ...state, choices })
    }
    return <section><h1>{ko.methods}</h1>{ko.questions.map(({ name, labels }, question) => <fieldset className="panel" key={name}>
      <legend>{name}</legend><div className="row">{labels.map((label, option) => <button key={label} type="button"
        aria-pressed={chosen[question] === option} onClick={() => select(question, option)}>{label}{option === 0 && <span> · {ko.recommended}</span>}</button>)}</div>
    </fieldset>)}<fieldset className="panel" aria-describedby="jumpcut-explanation">
      <legend>{ko.jumpcut.question}</legend>
      <p id="jumpcut-explanation">{ko.jumpcut.help}</p>
      <div className="row">{(['none', 'light', 'strong'] as const).map((jumpcut) =>
        <button key={jumpcut} type="button" aria-pressed={(state.choices.jumpcut ?? 'none') === jumpcut}
          onClick={() => onChange({ ...state, choices: { ...state.choices, jumpcut } })}>{ko.jumpcut.choices[jumpcut]}</button>)}</div>
    </fieldset><div className="row"><button className="primary" disabled={busy} onClick={onNext}>{ko.next}</button></div></section>
  }
  if (state.step === 3) return <section><h1>{ko.material}</h1><div className="panel stack">
    <label>{ko.keywordQuestion}<input value={state.keyword} maxLength={60} onChange={(event) => onChange({ ...state, keyword: event.target.value })}/></label>
    <label>{ko.topic} <small>{ko.optional}</small><input value={state.topic} maxLength={100} onChange={(event) => onChange({ ...state, topic: event.target.value })}/></label>
    <div className="row"><button className="primary" disabled={busy} onClick={() => onMake()}>{ko.make}</button>
      <button disabled={busy} onClick={() => onMake(true)}>{ko.noKeyword}</button></div>
  </div></section>
  if (state.step === 4) return <Progress job={progress}/>
  const contact = stills?.artifacts?.find(({ path }) => path.endsWith('contact.jpg'))
  return <section><h1>{ko.check}</h1>{contact && <img className="media" alt={ko.contact} src={window.shortcut.media.url(contact.path)}/>}</section>
}
