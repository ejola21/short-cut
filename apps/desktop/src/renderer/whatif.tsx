import { useEffect, useRef, useState } from 'react'
import type { Job, Plan, SceneCatalog, WhatifStory, WhatifStoryInput, WhatifTopic } from '@short-cut/schema'
import { editWhatifBeat, whatifCaptions, whatifVisualChecks } from '../shared/whatif-delivery.ts'
import { whatifRuleErrors, whatifSets, whatifShots } from '../shared/whatif.ts'
import { Progress } from './reels.tsx'
import { ko } from './strings.ko.ts'

const c = ko.whatifCopy
const shotLabels: Record<string, string> = { arrive: '도착', 'look-up': '둘러보기', walk: '걷기', hands: '손 뻗기', reversal: '반전' }
type Props = {
  step: number; catalog: SceneCatalog; plan?: Plan; topics: WhatifTopic[]; busy: boolean; progress?: Job; preview?: Job; final?: Job;
  onStep: (step: number) => void; onTopics: (draft: string, recent: string[]) => void;
  onStory: (input: WhatifStoryInput) => void; onPreview: (story: WhatifStory) => void; onMake: () => void; onAgain: () => void;
}
export function Whatif({ step, catalog, plan, topics, busy, progress, preview, final, onStep, onTopics, onStory, onPreview, onMake, onAgain }: Props) {
  const sets = whatifSets(catalog).filter(({ id }) => id !== 'three.alien-seoul')
  const [question, setQuestion] = useState(plan?.whatif?.question ?? '')
  const [firstSet, setFirstSet] = useState(plan?.whatif?.set ?? sets.find(({ id }) => id === 'three.gwanghwamun')?.id ?? sets[0]?.id ?? '')
  const [seconds, setSeconds] = useState<45 | 60 | 75>((plan?.source.durationSec as 45 | 60 | 75) ?? 60)
  const [counter, setCounter] = useState<WhatifStoryInput['counter']>('survivors')
  const [custom, setCustom] = useState({ label: '남은 물 (가정)', start: 100, end: 0, unit: '개', curve: 'linear' as const })
  const [draft, setDraft] = useState(plan?.whatif)
  const [focusTime, setFocusTime] = useState<number>()
  const [copyMessage, setCopyMessage] = useState('')
  const recent = useRef<string[]>([])
  useEffect(() => { setDraft(plan?.whatif) }, [plan])
  useEffect(() => {
    if (step !== 2 || focusTime === undefined) return
    document.getElementById(`whatif-beat-${focusTime}`)?.scrollIntoView({ block: 'center' })
    document.getElementById(`whatif-beat-${focusTime}`)?.querySelector<HTMLInputElement>('td:nth-child(3) input')?.focus()
  }, [step, focusTime])
  const input = (): WhatifStoryInput => ({ question: question.trim(), firstSet, seconds, counter: counter === undefined ? custom : counter })
  const regenerate = () => onStory(input())
  const suggest = () => { recent.current = [...recent.current, ...topics.map(({ question }) => question)].slice(-10); onTopics(question, recent.current) }
  let problem: string | undefined
  if (draft && plan) {
    problem = whatifRuleErrors(draft, catalog, plan.source.durationSec).join(' ') || undefined
  }
  const shotName = (shot: string) => {
    const [id, name] = shot.split('/')
    return `${sets.find((set) => set.id === id)?.name ?? c.place} · ${shotLabels[name] ?? c.shot}`
  }
  const update = (edit: (story: WhatifStory) => WhatifStory) => { if (draft) setDraft(edit(draft)) }
  const fix = (time?: number) => { setFocusTime(time); onStep(2) }
  const mediaJob = step === 4 ? final : preview
  const media = mediaJob?.artifacts?.find(({ kind }) => kind === 'video')
  const check = mediaJob?.whatifChecks
  const visual = plan && whatifVisualChecks(plan)
  const checks: [string, boolean | undefined][] = [
    [c.titleCheck, visual?.title], [c.contrastCheck, visual?.contrast], [c.counterCheck, visual?.counter],
    [c.silenceCheck, check?.silence],
    [c.volumeCheck + (check ? ` · ${check.integratedLufs.toFixed(1)} LUFS` : ''), check && Math.abs(check.integratedLufs + 14) <= 1],
    [c.peakCheck + (check ? ` · ${check.truePeakDbtp.toFixed(1)} dBTP` : ''), check && check.truePeakDbtp <= -1],
  ]
  const facts = (story: WhatifStory) => <div className="panel stack"><h2>{c.facts}</h2>
    {story.counter.source ? <><p>{c.sourceFound}</p><p>{story.counter.source}</p></> : <p>{c.assumed}</p>}
    <p>{story.counter.label} · {story.counter.start.toLocaleString('ko-KR')} → {story.counter.end.toLocaleString('ko-KR')}{story.counter.unit}</p>
    {story.beats.filter(({ caption }) => caption.includes('(가정)')).map(({ t, caption }) => <small key={t}>{t}초 · {caption}</small>)}
  </div>

  if (step >= 3) return <section className="whatif"><h1>{step === 4 ? (media ? c.done : c.finish) : c.approve}</h1>
    {busy && <Progress job={progress}/>}
    <div className="whatif-two"><div>{media && <video className="whatif-phone" key={media.path} controls aria-label={step === 4 ? ko.finalVideo : c.preview} src={window.shortcut.media.url(media.path)}/>}</div>
      <div className="stack">{step === 3 ? <div className="panel stack"><h2>{c.strip}</h2><div className="whatif-filmstrip">
        {preview?.artifacts?.filter(({ kind, timeSec }) => kind === 'image' && timeSec !== undefined).map((image) =>
          <button key={image.path} disabled={busy} onClick={() => fix(plan?.whatif?.beats.filter(({ t }) => t <= image.timeSec!).at(-1)?.t)}>
            <img alt="" src={window.shortcut.media.url(image.path)}/><small>{image.timeSec}초</small></button>)}
      </div><small>{c.stripHint}</small></div> : plan?.whatif && <div className="panel stack"><h2>{c.post}</h2>
        {(final?.captions ?? whatifCaptions(plan.whatif)).map((text, index) => <div className="stack" key={index}>
          <textarea aria-label={`${c.post} ${index + 1}`} readOnly rows={7} value={text}/>
          <button onClick={() => { void navigator.clipboard.writeText(text).then(() => setCopyMessage(c.copied)).catch(() => setCopyMessage(c.copyFailed)) }}>{c.copy} {index + 1}</button>
        </div>)}<p role="status">{copyMessage}</p></div>}
        <div className="panel stack"><h2>{c.checks}</h2><ul className="whatif-checks">{checks.map(([label, pass]) => <li key={label}>
          <span>{pass === undefined ? c.pending : pass ? `✓ ${c.passed}` : c.failed} · {label}</span>
          <button disabled={busy} onClick={() => fix()}>{c.fix}</button></li>)}</ul></div>
        {step === 4 && plan?.whatif && facts(plan.whatif)}
      </div></div>
    <div className="row">{step === 4 ? <>
      {!media && !busy && <button className="primary" onClick={onMake}>{c.finish}</button>}
      {final && <button disabled={busy} onClick={() => void window.shortcut.desktop.act('result', final.id)}>{ko.showFolder}</button>}
      <button disabled={busy} onClick={onAgain}>{c.next}</button>
    </> : <><button disabled={busy} onClick={() => onStep(2)}>{ko.back}</button>
      {!media && !busy && draft && <button onClick={() => onPreview(draft)}>{c.preview}</button>}
      <button className="primary" disabled={busy || !media} onClick={onMake}>{c.finish}</button></>}</div>
  </section>

  if (step === 2 && draft) return <section className="whatif"><h1>{c.review}</h1><p>{c.editHint}</p>
    <fieldset disabled={busy} className="stack">
      <div className="panel whatif-table"><table><thead><tr>{[c.time, c.shot, c.caption, c.center, c.sound].map((title) => <th key={title}>{title}</th>)}</tr></thead>
        <tbody>{draft.beats.map((beat, index) => <tr key={index} id={`whatif-beat-${beat.t}`}>
          <td><input aria-label={`${index + 1} ${c.time}`} type="number" step="0.1" value={beat.t} onChange={(event) => update((story) => editWhatifBeat(story, index, { t: Number(event.target.value) }))}/></td>
          <td><select aria-label={`${index + 1} ${c.shot}`} value={beat.setShot} onChange={(event) => update((story) => editWhatifBeat(story, index, { setShot: event.target.value }))}>
            {whatifShots(catalog).map((shot) => <option key={shot} value={shot}>{shotName(shot)}</option>)}</select></td>
          <td><input aria-label={`${index + 1} ${c.caption}`} maxLength={40} value={beat.caption} onChange={(event) => update((story) => editWhatifBeat(story, index, { caption: event.target.value }))}/></td>
          <td><input aria-label={`${index + 1} ${c.center}`} maxLength={120} value={beat.centerTitle ?? ''} onChange={(event) => update((story) => editWhatifBeat(story, index, { centerTitle: event.target.value || undefined }))}/></td>
          <td><select aria-label={`${index + 1} ${c.sound}`} value={beat.sfx ?? ''} onChange={(event) => update((story) => editWhatifBeat(story, index, { sfx: event.target.value || undefined }))}>
            <option value="">{c.autoSound}</option><option value="none">{c.none}</option>{catalog.sounds?.filter(({ id }) => id.startsWith('whatif-')).map(({ id, label }) => <option key={id} value={id}>{label}</option>)}
          </select></td></tr>)}</tbody></table></div>
      <div className="panel grid">{(['label', 'unit', 'start', 'end', 'source'] as const).map((key) => <label key={key}>
        {{ label: c.counterLabel, unit: c.unit, start: c.start, end: c.end, source: c.source }[key]}
        <input type={key === 'start' || key === 'end' ? 'number' : 'text'} value={draft.counter[key] ?? ''}
          onChange={(event) => update((story) => ({ ...story, counter: { ...story.counter, [key]: key === 'start' || key === 'end' ? Number(event.target.value) : key === 'source' ? event.target.value || undefined : event.target.value } }))}/>
      </label>)}<small>{c.factHint}</small></div>
      <div className="panel stack"><label>{c.reversalTime}<input type="number" step="0.1" value={draft.reversal.at} onChange={(event) => update((story) => ({ ...story, reversal: { ...story.reversal, at: Number(event.target.value) } }))}/></label>
        <label>{c.reversal}<input maxLength={40} value={draft.reversal.text} onChange={(event) => update((story) => ({ ...story, reversal: { ...story.reversal, text: event.target.value }, beats: story.beats.map((beat) => beat.t === story.reversal.at ? { ...beat, caption: event.target.value } : beat) }))}/></label>
        <label>{c.ending}<input maxLength={40} value={draft.ending} onChange={(event) => update((story) => editWhatifBeat(story, story.beats.length - 1, { caption: event.target.value }))}/></label>
      </div>
    </fieldset>
    {facts(draft)}{problem && <p className="error" role="alert">{problem}</p>}{busy && <Progress job={progress}/>}
    <div className="row"><button disabled={busy} onClick={() => onStep(1)}>{ko.back}</button><button disabled={busy} onClick={regenerate}>{c.remake}</button>
      <button className="primary" disabled={busy || Boolean(problem)} onClick={() => onPreview(draft)}>{c.preview}</button></div>
  </section>

  return <section className="whatif"><h1>{c.topic}</h1><fieldset disabled={busy} className="stack">
    <div className="panel stack"><label>{c.question}<div className="row whatif-question"><input aria-label={c.question} maxLength={120} value={question} placeholder="만약 광화문광장에 나만 남았다면?" onChange={(event) => setQuestion(event.target.value)}/>
      <button onClick={suggest}>{c.suggest}</button></div></label><small>{c.hint}</small>
      <div className="whatif-topics">{topics.map((topic) => <button className="tile" key={topic.question} aria-pressed={question === topic.question} onClick={() => {
        setQuestion(topic.question); setFirstSet(topic.set)
        const value = /([\d,]+(?:\.\d+)?)\s*([^\d\s()]+)?/u.exec(topic.counter)
        setCounter({ label: topic.counter.includes('(가정)') ? topic.counter : `${topic.counter} (가정)`, unit: value?.[2] ?? '',
          start: value ? Number(value[1].replaceAll(',', '')) : 100, end: 0, curve: 'linear' })
      }}><strong>{topic.question}</strong><small>{sets.find(({ id }) => id === topic.set)?.name} · {topic.counter} · {topic.twist}</small></button>)}</div>
      <div><button onClick={suggest}>{c.other}</button></div>
    </div>
    <div className="panel stack"><h2>{c.place}</h2><div className="whatif-places">{sets.map((set) => <button key={set.id} aria-pressed={set.id === firstSet} onClick={() => setFirstSet(set.id)}>
      {set.preview?.still && <img loading="lazy" alt="" onError={(event) => { event.currentTarget.hidden = true }} src={`sc-assets://bundle/${set.preview.still}`}/>}<span>{set.name}</span></button>)}</div><small>{c.placeHint}</small></div>
    <div className="grid"><div className="panel stack"><h2>{c.length}</h2><div className="row">{([45, 60, 75] as const).map((length) => <button key={length} aria-pressed={seconds === length} onClick={() => setSeconds(length)}>{length}초</button>)}</div></div>
      <div className="panel stack"><label>{c.counter}<select aria-label={c.counter} value={typeof counter === 'object' ? 'topic' : counter ?? 'custom'} onChange={(event) => setCounter(event.target.value === 'custom' ? undefined : event.target.value as 'survivors' | 'countdown')}>
        <option value="survivors">{c.survivors}</option><option value="countdown">{c.countdown}</option>{typeof counter === 'object' && <option value="topic">{counter.label}</option>}<option value="custom">{c.custom}</option></select></label><small>{c.factHint}</small>
        {counter === undefined && (['label', 'unit', 'start', 'end'] as const).map((key) => <label key={key}>{{ label: c.counterLabel, unit: c.unit, start: c.start, end: c.end }[key]}
          <input type={key === 'start' || key === 'end' ? 'number' : 'text'} value={custom[key]} onChange={(event) => setCustom({ ...custom, [key]: key === 'start' || key === 'end' ? Number(event.target.value) : event.target.value })}/></label>)}
      </div></div>
    <div><button className="primary" disabled={!question.trim().endsWith('?') || !firstSet} onClick={regenerate}>{c.make}</button></div>
  </fieldset>{busy && <Progress job={progress}/>}</section>
}
