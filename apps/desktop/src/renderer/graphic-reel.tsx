import { useState } from 'react'
import type { Job, Plan, SceneCatalog } from '@short-cut/schema'
import type { GraphicSelection } from '../shared/workflow.ts'
import { Progress } from './reels.tsx'
import { ko } from './strings.ko.ts'
import { matchesMotion } from '../shared/scene-ref.ts'

type Props = {
  step: number; catalog: SceneCatalog; plan?: Plan; sfxDefault: boolean; busy: boolean;
  progress?: Job; preview?: Job; final?: Job;
  onStep: (step: number) => void; onPreview: (scenes: GraphicSelection[], sfx: boolean) => void;
  onMake: () => void; onAgain: () => void;
}

export function GraphicReel({ step, catalog, plan, sfxDefault, busy, progress, preview, final, onStep, onPreview, onMake, onAgain }: Props) {
  const [query, setQuery] = useState('')
  const [sfx, setSfx] = useState(plan?.sfx ?? sfxDefault)
  const motions = catalog.scenes.filter(({ category, legacyId }) => category === 'motion' && legacyId)
  const byNumber = new Map(motions.map((entry) => [entry.legacyId, entry]))
  const [selected, setSelected] = useState<GraphicSelection[]>(() => plan?.items.flatMap(({ sceneId, params }) => {
    const id = motions.find((entry) => entry.id === sceneId)?.legacyId
    return id ? [{ id, texts: Object.fromEntries(Object.entries(params).filter((value): value is [string, string] => typeof value[1] === 'string')) }] : []
  }) ?? [])
  const matches = motions.filter((entry) => matchesMotion(entry, query)).sort((a, b) => Number(a.legacyId!.slice(1)) - Number(b.legacyId!.slice(1)))
  const media = (step === 4 ? final : preview)?.artifacts?.find(({ kind }) => kind === 'video')

  if (step >= 3) return <section>
    <h1>{step === 4 ? ko.done : ko.check}</h1>
    {media && <video className="media" key={media.path} controls aria-label={step === 4 ? ko.finalVideo : ko.quick}
      src={window.shortcut.media.url(media.path)}/>}
    {busy && <Progress job={progress}/>}
    <div className="row">{step === 4 ? <>
      <button onClick={onAgain}>{ko.again}</button>
      {final && <button onClick={() => void window.shortcut.desktop.act('result', final.id)}>{ko.showFolder}</button>}
    </> : <>
      <button disabled={busy} onClick={() => onStep(2)}>{ko.back}</button>
      <button className="primary" disabled={busy || !media} onClick={onMake}>{ko.approve}</button>
      {!media && !busy && <button onClick={() => onPreview(selected, sfx)}>{ko.quick}</button>}
    </>}</div>
  </section>

  if (step === 2) return <section><h1>{ko.graphicText}</h1>
    {selected.map(({ id, texts }, index) => {
      const entry = byNumber.get(id)
      const fields = entry?.options.properties as Record<string, { title?: string; default?: unknown }> | undefined
      return <fieldset className="panel stack" key={`${id}-${index}`}>
        <legend>{ko.sceneNumber(index + 1)} · {id} {entry?.name}</legend>
        {entry?.textSlots.map((key, slot) => <label key={key}>{fields?.[key]?.title ?? ko.textField(slot + 1)}
          <input disabled={busy} maxLength={250} value={texts?.[key] ?? String(fields?.[key]?.default ?? '')}
            onChange={(event) => setSelected(selected.map((scene, i) => i === index ?
              { ...scene, texts: { ...texts, [key]: event.target.value } } : scene))}/></label>)}
      </fieldset>
    })}
    <label className="row"><input type="checkbox" checked={sfx} onChange={(event) => setSfx(event.target.checked)} disabled={busy}/>{ko.sfx}</label>
    {busy && <Progress job={progress}/>}
    <div className="row"><button disabled={busy} onClick={() => onStep(1)}>{ko.back}</button>
      <button className="primary" disabled={busy || selected.length < 2} onClick={() => onPreview(selected, sfx)}>{ko.quick}</button></div>
  </section>

  return <section><h1>{ko.graphic}</h1><p>{ko.graphicRange}</p>
    <div className="panel stack"><h2>{ko.graphicOrder}</h2>
      <ol>{selected.map(({ id }, index) => <li key={`${id}-${index}`}>
        <div className="row"><strong>{id} · {byNumber.get(id)?.name}</strong>
          <button disabled={index === 0 || busy} onClick={() => {
            const order = [...selected]
            order.splice(index - 1, 2, order[index], order[index - 1])
            setSelected(order)
          }}>{ko.graphicEarlier}</button>
          <button disabled={busy} onClick={() => setSelected(selected.filter((_, i) => i !== index))}>{ko.sceneDelete}</button></div>
      </li>)}</ol>
      <div><button className="primary" disabled={busy || selected.length < 2} onClick={() => onStep(2)}>{ko.next}</button></div>
    </div>
    <label>{ko.motionSearch}<input type="search" value={query} placeholder={ko.motionSearchExample} onChange={(event) => setQuery(event.target.value)}/></label>
    {!matches.length && <p>{ko.motionSearchEmpty}</p>}
    <div className="grid catalog">{matches.map((entry) => <button key={entry.id} disabled={busy || selected.length >= 8}
      onClick={() => setSelected([...selected, { id: entry.legacyId! }])}>
      {entry.preview && <img loading="lazy" alt="" src={`sc-assets://bundle/${entry.preview.still}`}/>}
      {entry.legacyId} · {entry.name}
    </button>)}</div>
  </section>
}
