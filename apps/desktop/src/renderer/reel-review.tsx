import { isSceneNumber, matchesMotion, matchesSceneNumber } from '../shared/scene-ref.ts'
import { motionWindow } from '../shared/motion-window.ts'
import { matchesSet } from '../../../../packages/mcp-adapter/src/scene-lookup.mjs'
import { applySet } from '../../../../packages/scenes/_sets/apply.mjs'
import { useEffect, useRef, useState } from 'react'
import type { Job, Plan, SceneCatalog, SceneCatalogEntry } from '@short-cut/schema'
import type { AnalysisSummary } from '../shared/workflow.ts'
import { ko } from './strings.ko.ts'
import { editTextField, replaceScene, textFields } from './workflow.ts'

type Props = {
  plan: Plan; analysis: AnalysisSummary; catalog: SceneCatalog; stills?: Job; video?: Job; busy: boolean; showScenes: boolean;
  onPreview: () => void; onRefreshStills: () => void; onPublish: () => void; onPlan: (plan: Plan) => void;
  onCaptions: (segments: { id: string; text: string }[]) => void; onCuts: (restored: Set<number>) => void;
  onReframe: (enabled: boolean) => void;
}
const imageUrl = (path: string) => `sc-assets://bundle/${path}`
export function LookPicker({ catalog, current, select }: { catalog: SceneCatalog; current?: string;
  select: (id: SceneCatalog['looks'][number]['id']) => void }) {
  return <div className="grid looks">{catalog.looks.map(({ id, name, surface, accentOnSurface }) => <button key={id} data-look={id}
    aria-pressed={current === id} onClick={() => select(id)}>
    <span className="swatch" style={surface && id !== 'mono' ? { background: surface, color: accentOnSurface } : undefined} aria-hidden="true">{ko.lookSample}</span>{name}</button>)}</div>
}
export function ReelReview({ plan, analysis, catalog, stills, video, busy, showScenes, onPreview, onRefreshStills, onPublish, onPlan, onCaptions, onCuts, onReframe }: Props) {
  const [panel, setPanel] = useState<'captions' | 'scenes' | 'cuts' | 'looks' | 'sets' | null>(showScenes ? 'scenes' : null)
  const [selected, setSelected] = useState<string>()
  const [adding, setAdding] = useState(false)
  const [pick, setPick] = useState(false)
  const [motionSearch, setMotionSearch] = useState('')
  const [setSearch, setSetSearch] = useState('')
  const [restored, setRestored] = useState(new Set<number>())
  const [segments, setSegments] = useState(analysis.transcript?.segments ?? [])
  const [draft, setDraft] = useState(plan)
  useEffect(() => { setSegments(analysis.transcript?.segments ?? []); setRestored(new Set()) }, [analysis])
  useEffect(() => setDraft(plan), [plan])
  const [editing, setEditing] = useState(showScenes)
  const item = draft.items.find(({ id }) => id === selected)
  const scene = catalog.scenes.find(({ id }) => id === item?.sceneId)
  const contact = stills?.artifacts?.find(({ path }) => path.endsWith('contact.jpg'))
  const frames = stills?.artifacts?.filter(({ kind, path }) => kind === 'image' && path !== contact?.path) ?? []
  const columns = Math.min(3, frames.length)
  const hasTimes = frames.length > 0 && frames.every(({ timeSec }) => timeSec !== undefined)
  const player = useRef<HTMLVideoElement>(null)
  const pendingTime = useRef<number | undefined>(undefined)
  const fast = video?.artifacts?.find(({ kind }) => kind === 'video')
  const numeric = (value: string) => Number(value)
  function setItem(update: Partial<NonNullable<typeof item>>) {
    setDraft({ ...draft, items: draft.items.map((entry) => entry.id === selected ? { ...entry, ...update } : entry) })
  }
  function choose(entry: SceneCatalogEntry, params?: Record<string, unknown>, presetId?: string) {
    const placement = adding && entry.category === 'motion'
      ? motionWindow(draft.source.durationSec, typeof entry.defaultDuration === 'number' ? entry.defaultDuration : 2.5, segments, player.current?.currentTime)
      : undefined
    const next = replaceScene(draft, entry, adding ? undefined : selected, params, placement, presetId)
    setDraft(next); setSelected(adding ? next.items.at(-1)?.id : selected)
    setPick(false); setAdding(false)
  }
  function percent(time: number, duration: number) { return `${Math.min(100, 100 * time / Math.max(0.01, duration))}%` }
  function seekSelected(element: HTMLVideoElement) {
    const time = pendingTime.current
    if (time === undefined || element.readyState < 1) return
    element.currentTime = Math.min(time, element.duration)
    pendingTime.current = undefined
    element.scrollIntoView({ block: 'nearest' })
  }
  function chooseTime(time: number) {
    pendingTime.current = time
    if (player.current) seekSelected(player.current)
    else if (!fast) onPreview()
  }
  const motions = pick ? catalog.scenes.filter((entry) => entry.category === 'motion' && matchesMotion(entry, motionSearch))
    .sort((a, b) => Number(a.legacyId?.slice(1)) - Number(b.legacyId?.slice(1))) : []
  const search = motionSearch.trim()
  const numbered = isSceneNumber(search)
  const effects = (pick ? catalog.scenes : []).filter(({ kind }) => kind !== 'card').flatMap((entry) => {
    const matches = (id?: string, name?: string) => numbered ? matchesSceneNumber(id, search)
      : [id, name, entry.name, entry.description].some((text) => text?.toLowerCase().includes(search.toLowerCase()))
    const base = { key: entry.id, label: entry.name, detail: entry.description, legacyId: entry.legacyId,
      still: entry.preview?.still, choose: () => choose(entry) }
    const variants = (entry.presets ?? []).filter(({ legacyId, name }) =>
      (entry.category !== 'motion' || legacyId?.startsWith('R')) && matches(legacyId, name))
      .map(({ id, name, options, params, still, legacyId }) => ({
        key: `${entry.id}.${id}`, label: name ?? entry.name, detail: entry.name, legacyId, still,
        choose: () => choose(entry, options ?? params, id),
      }))
    const showBase = entry.category !== 'motion' && (!entry.presets?.some(({ legacyId }) => !legacyId) || entry.legacyId)
    return [...(showBase && matches(entry.legacyId) ? [base] : []), ...variants]
  })
  const chooseImages = scene?.needs.includes('stills') &&
    Object.hasOwn((scene.options.properties ?? {}) as object, 'images')
  const slotLabels = scene?.options.properties as Record<string, { title?: string }> | undefined
  const sets = (catalog.sets ?? []).filter((set) => matchesSet(set, setSearch))
  return <section className="reel-review"><h1>{ko.check}</h1>
    {contact && <div className="reel-contact">
      <img alt={ko.contact} src={window.shortcut.media.url(contact.path)}/>
      {hasTimes && <div className="reel-contact-targets" role="group" aria-label={ko.contactTimes}
        style={{ gridTemplateColumns: `repeat(${columns}, 1fr)`, gridTemplateRows: `repeat(${Math.ceil(frames.length / columns)}, 1fr)` }}>
        {frames.map(({ path, timeSec }) => <button key={path} type="button" disabled={busy}
          aria-label={ko.goToPreviewTime(timeSec!)} onClick={() => chooseTime(timeSec!)} />)}
      </div>}
    </div>}
    {fast && <video key={fast.path} className="media" ref={player} aria-label={ko.quick} controls preload="metadata"
      onLoadedMetadata={(event) => seekSelected(event.currentTarget)} src={window.shortcut.media.url(fast.path)}/>}
    {analysis.reframe && <fieldset className="panel">
      <legend>{ko.reframe}</legend>
      <p>{ko.reframeHint}</p>
      <label className="row"><input type="checkbox" aria-label={ko.reframe} checked={analysis.reframe.reason !== 'disabled'} disabled={busy}
        onChange={(event) => onReframe(event.target.checked)}/>{ko.reframeStatus[analysis.reframe.reason]}</label>
    </fieldset>}
    <div className="row">
      {contact && !hasTimes && <button disabled={busy} onClick={onRefreshStills}>{ko.refreshContact}</button>}
      {!fast && <button disabled={busy} onClick={onPreview}>{ko.quick}</button>}
      <button aria-expanded={editing} disabled={busy} onClick={() => setEditing(!editing)}>{ko.edit}</button>
      {Boolean(catalog.sets?.length) && <button aria-expanded={editing && panel === 'sets'} disabled={busy} onClick={() => {
        setEditing(true); setPanel('sets'); setSetSearch('')
      }}>{ko.chooseSet}</button>}
      <button className="primary" disabled={busy} onClick={onPublish}>{ko.approve}</button>
    </div>
    {editing && <div className="panel stack">
      <div className="row" role="group" aria-label={ko.edit}>
        {([['captions', ko.captions], ['scenes', ko.sceneEdit], ['cuts', ko.cutEdit], ['looks', ko.looks]] as const).map(([id, name]) =>
          <button key={id} disabled={busy} aria-pressed={panel === id} onClick={() => { setPanel(id); setPick(false) }}>{name}</button>)}
      </div>
      {panel === 'sets' && <section className="stack"><h2>{ko.chooseSet}</h2>
        <label>{ko.setSearch}<input type="search" value={setSearch} placeholder="S12"
          onChange={(event) => setSetSearch(event.target.value)}/></label>
        <p>{ko.setReplaceHint}</p>
        {sets.length ? <div className="grid catalog">
          {sets.map((set) => <button key={set.id} disabled={busy} onClick={() => {
            const next = applySet(draft, set, catalog.scenes)
            setSelected(undefined); setPick(false); setPanel('scenes')
            onPlan(next)
          }}><span>{set.id} · {set.name}</span><small>{set.description}</small></button>)}
        </div> : <p>{ko.noSets}</p>}
      </section>}
      {panel === 'captions' && <section><h2>{ko.captions}</h2>{segments.length ? segments.map((segment, index) =>
        <label key={segment.id}>{ko.sentenceNumber(index + 1)} · {ko.time(segment.start)}
          <input disabled={busy} maxLength={2000} value={segment.text} placeholder={ko.captionsPlaceholder} onChange={(event) =>
            setSegments(segments.map((entry) => entry.id === segment.id ? { ...entry, text: event.target.value } : entry))}/></label>) : <p>{ko.noCaptions}</p>}
        <div><button className="primary" disabled={busy || !segments.length} onClick={() => onCaptions(segments.map(({ id, text }) => ({ id, text })))}>{ko.save}</button></div>
      </section>}
      {panel === 'scenes' && <section><h2>{ko.sceneEdit}</h2>
        {draft.items.map((entry, index) => <div className="timeline" key={entry.id}>
          <button disabled={busy} aria-pressed={entry.id === selected} aria-label={`${ko.sceneNumber(index + 1)} ${catalog.scenes.find(({ id }) => id === entry.sceneId)?.name ?? entry.sceneId}`}
            style={{ left: percent(entry.start, draft.source.durationSec), width: percent(entry.end - entry.start, draft.source.durationSec) }}
            onClick={() => { setSelected(entry.id); setPick(false) }}>{catalog.scenes.find(({ id }) => id === entry.sceneId)?.name ?? entry.sceneId}</button></div>)}
        <div className="row"><button disabled={busy} onClick={() => { setAdding(true); setMotionSearch(''); setPick(true) }}>{ko.sceneAdd}</button>
          {item && <><button disabled={busy} onClick={() => { setAdding(false); setMotionSearch(''); setPick(true) }}>{ko.sceneReplace}</button>
            <button disabled={busy} onClick={() => { setDraft({ ...draft, items: draft.items.filter(({ id }) => id !== selected) }); setSelected(undefined) }}>{ko.sceneDelete}</button></>}
          <button className="primary" disabled={busy || draft === plan} onClick={() => onPlan(draft)}>{ko.save}</button>
        </div>
        {item && <div className="grid">
          <label>{ko.sceneTime}<input disabled={busy} type="number" step="0.1" min={0} max={draft.source.durationSec} value={item.start} onChange={(event) => setItem({ start: numeric(event.target.value) })}/></label>
          <label>{ko.sceneEnd}<input disabled={busy} type="number" step="0.1" min={0} max={draft.source.durationSec} value={item.end} onChange={(event) => setItem({ end: numeric(event.target.value) })}/></label>
          {catalog.sounds?.length ? <label>{ko.sceneSound}<select disabled={busy} value={
            typeof item.params.sfx === 'string' ? item.params.sfx : item.params.sfx === false ? 'off' : ''
          } onChange={(event) => {
            const sound = event.target.value
            const { sfx: _sfx, ...params } = item.params
            setItem({ params: sound ? { ...params, sfx: sound === 'off' ? false : sound } : params })
          }}>
            <option value="">{ko.defaultSound}</option><option value="off">{ko.noSound}</option>
            {(['original', 'reelycut'] as const).map((group) => <optgroup key={group}
              label={group === 'original' ? ko.originalSounds : ko.reelycutSounds}>
              {catalog.sounds!.filter((entry) => entry.group === group).map(({ id, label }) => <option key={id} value={id}>{label}</option>)}
            </optgroup>)}
          </select></label> : null}
          {chooseImages && <div className="row">
            <button disabled={busy} onClick={() => void window.shortcut.desktop.choose('directory').then((folder) => {
              if (folder) setItem({ params: { ...item.params, images: folder } })
            })}>사진 폴더 고르기</button>
            {typeof item.params.images === 'string' && item.params.images && <button disabled={busy} onClick={() => {
              const { images: _images, ...params } = item.params
              setItem({ params })
            }}>기본 사진 쓰기</button>}
          </div>}
          {scene?.textSlots.flatMap((slot, index) => textFields(item.params, slot).map(({ keys, value }, field) =>
            <label key={keys.join('.')}>{slotLabels?.[slot]?.title ?? ko.textField(index + field + 1)}<input disabled={busy} value={value} maxLength={250}
              onChange={(event) => setItem({ params: editTextField(item.params, keys, event.target.value) })}/></label>))}
        </div>}
        {pick && <section aria-label={ko.sceneList}><h3>{ko.chooseScene}</h3>
          <label>{ko.sceneSearch}<input type="search" value={motionSearch} placeholder={ko.sceneSearchExample}
            onChange={(event) => setMotionSearch(event.target.value)}/></label>
          {effects.length > 0 && <section><h4>{ko.reelEffects}</h4><div className="grid catalog">
            {effects.map((entry) => <button key={entry.key} disabled={busy} onClick={entry.choose}>
              {entry.still && <img loading="lazy" alt="" src={imageUrl(entry.still)}/>}
              <span>{[entry.legacyId, entry.label].filter(Boolean).join(' · ')}</span>
              {entry.detail && <small>{entry.detail}</small>}
            </button>)}
          </div></section>}
          {catalog.scenes.some(({ category }) => category === 'motion') && <section className="stack">
            <h3>{ko.motionGraphics}</h3>
            {!motions.length && <p>{ko.motionSearchEmpty}</p>}
            {ko.motionGroups.map((group) => {
              const entries = motions.filter((entry) => entry.group === group)
              return entries.length > 0 && <section key={group}><h4>{group}</h4><div className="grid catalog">
                {entries.map((entry) => <button key={entry.id} disabled={busy} onClick={() => choose(entry)}>
                  {entry.preview && <img loading="lazy" alt="" src={imageUrl(entry.preview.still)}/>}
                  <span>{entry.legacyId} · {entry.name}</span><small>{entry.description}</small>
                </button>)}
              </div></section>
            })}
          </section>}
        </section>}
      </section>}
      {panel === 'cuts' && <section><h2>{ko.cutEdit}</h2>{analysis.cuts?.cuts.length ? analysis.cuts.cuts.map((cut, index) =>
        <div className="timeline" key={cut.start}><button className="cut" disabled={busy} aria-pressed={restored.has(index)}
          style={{ left: percent(cut.start, analysis.cuts!.sourceDurationSec), width: percent(cut.end - cut.start, analysis.cuts!.sourceDurationSec) }}
          aria-label={`${ko.time(cut.start)} · ${restored.has(index) ? ko.restoreCut : ko.keepCut}`}
          onClick={() => { const next = new Set(restored); if (next.has(index)) next.delete(index); else next.add(index); setRestored(next) }}>
          {restored.has(index) ? ko.restoreCut : ko.keepCut}</button></div>) : <p>{ko.noCuts}</p>}
        <div><button className="primary" disabled={busy || !restored.size} onClick={() => onCuts(restored)}>{ko.applyCuts}</button></div>
      </section>}
      {panel === 'looks' && <section><h2>{ko.looks}</h2><LookPicker catalog={catalog} current={plan.theme?.preset} select={(preset) => {
        if (!busy) onPlan({ ...plan, theme: { ...plan.theme, preset } })
      }}/></section>}
    </div>}
  </section>
}

export function ReelDone({ job, again, cardnews }: { job?: Job; again: () => void; cardnews: () => void }) {
  const output = job?.artifacts?.find(({ kind }) => kind === 'video')
  return <section><h1>{ko.done}</h1>
    {output && <video className="media" aria-label={ko.finalVideo} controls src={window.shortcut.media.url(output.path)}/>}
    <div className="row">
      {job && <button onClick={() => void window.shortcut.desktop.act('result', job.id)}>{ko.showFolder}</button>}
      <button onClick={again}>{ko.again}</button><button className="primary" onClick={cardnews}>{ko.alsoCards}</button>
    </div>
  </section>
}
