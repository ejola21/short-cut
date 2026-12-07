import { useEffect, useState } from 'react'
import type { Deck, Job, SceneCatalog } from '@short-cut/schema'
import type { GuideState } from '../shared/workflow.ts'
import { Progress } from './reels.tsx'
import { ko } from './strings.ko.ts'
import { editTextField, textFields } from './workflow.ts'

type Props = {
  state: GuideState; catalog: SceneCatalog; busy: boolean; fromReel: boolean; deck?: Deck; cards?: Job; progress?: Job;
  onChange: (state: GuideState) => void; onMake: () => void; onSave: (deck: Deck) => void; onPublish: () => void; again: () => void;
}
export function Cardnews({ state, catalog, busy, fromReel, deck, cards, progress, onChange, onMake, onSave, onPublish, again }: Props) {
  const [selected, setSelected] = useState(0)
  const [draft, setDraft] = useState(deck)
  const [copied, setCopied] = useState(false)
  const [templateSearch, setTemplateSearch] = useState('')
  const [templateGroup, setTemplateGroup] = useState('')
  useEffect(() => { setDraft(deck) }, [deck])
  const templates = catalog.templates ?? []
  const query = templateSearch.trim().toLowerCase()
  const number = /^t?(\d{1,3})$/u.exec(query)?.[1]?.padStart(3, '0')
  const groups = [...new Set(templates.map(({ group }) => group ?? ko.basicTemplates))]
  const filtered = templates.filter(({ name, legacyId, group }) =>
    (!templateGroup || (group ?? ko.basicTemplates) === templateGroup) &&
    (!query || legacyId?.slice(1) === number || name.toLowerCase().includes(query)))
  const example = templates.find(({ id }) => id === state.template)
  if (state.step === 1) return <section><h1>{ko.cardTopic}</h1><div className="panel stack">
    {fromReel && <p>{ko.useTranscript}</p>}
    <label>{ko.topic}<input maxLength={100} value={state.topic} onChange={(event) => onChange({ ...state, topic: event.target.value })}/></label>
    <label>{ko.keywordQuestion}<input maxLength={60} value={state.keyword} onChange={(event) => onChange({ ...state, keyword: event.target.value })}/></label>
    {templates.length > 0 && <div className="stack" role="group" aria-label={ko.templates}>
      <div className="row template-filters">
        <label>{ko.findTemplate}<input type="search" placeholder={ko.templateSearch} value={templateSearch}
          onChange={(event) => { setTemplateSearch(event.target.value); setTemplateGroup('') }}/></label>
        <label>{ko.templateGroup}<select value={templateGroup} onChange={(event) => setTemplateGroup(event.target.value)}>
          <option value="">{ko.allTemplates}</option>{groups.map((name) => <option key={name}>{name}</option>)}
        </select></label>
      </div>
      <div className="row">
        <button aria-pressed={!state.template} onClick={() => onChange({ ...state, template: '' })}>{ko.chooseAutomatically}</button>
        {example && <span role="status">{[example.legacyId, example.name, example.description].filter(Boolean).join(' · ')}</span>}
      </div>
      {filtered.length ? <div className="template-grid">
        {filtered.map(({ id, name, legacyId, group, thumbnail }) =>
          <button key={id} aria-pressed={id === state.template} onClick={() => onChange({ ...state, template: id })}>
            {thumbnail && <img loading="lazy" width={160} height={200} alt="" src={`sc-assets://bundle/${thumbnail}`}/>}
            <span>{[legacyId, name].filter(Boolean).join(' · ')}</span>
            <small>{group ?? ko.basicTemplates}</small>
          </button>)}
      </div> : <p role="status">{ko.noTemplates}</p>}
    </div>}
    <div><button className="primary" disabled={busy || (!fromReel && !state.topic.trim())} onClick={onMake}>{ko.make}</button></div>
  </div></section>
  if (state.step === 2 || !cards) return <Progress job={progress}/>
  const images = cards.artifacts?.filter(({ kind }) => kind === 'image') ?? []
  const sheet = images.at(-1)
  if (state.step === 4) return <section><h1>{ko.done}</h1>
    {sheet && <img className="media" alt={ko.cardsOverview} src={window.shortcut.media.url(sheet.path)}/>}
    <div className="row"><button onClick={() => void window.shortcut.desktop.act('result', cards.id)}>{ko.showFolder}</button>
      <button onClick={() => void window.shortcut.desktop.act('copy', cards.id).then((result) => setCopied(result === true))}>{ko.copy}</button>
      <button onClick={again}>{ko.again}</button></div>
    {copied && <p role="status">{ko.copied}</p>}
  </section>
  const slide = draft?.slides[selected]
  const manifest = catalog.scenes.find(({ id }) => id === slide?.cardId)
  const TextControl = draft?.gallery ? 'textarea' : 'input'
  const card = selected < images.length - 1 ? images[selected] : undefined
  return <section><h1>{ko.check}</h1>
    <div className="preview-grid">{sheet && <img alt={ko.cardsOverview} src={window.shortcut.media.url(sheet.path)}/>}
      {card && <img alt={ko.cardNumber(selected + 1)} src={window.shortcut.media.url(card.path)}/>}</div>
    {draft && <div className="panel stack"><h2>{ko.cardEditor}</h2><div className="row" role="group" aria-label={ko.chooseCard}>
      {draft.slides.map(({ id }, index) => <button disabled={busy} aria-pressed={index === selected} key={id}
        onClick={() => setSelected(index)}>{ko.cardNumber(index + 1)}</button>)}</div>
      {slide && manifest?.textSlots.flatMap((slot, index) => textFields(slide.params, slot).map(({ keys, value }, field) =>
        <label key={keys.join('.')}>{ko.textField(index + field + 1)}<TextControl disabled={busy} maxLength={360} value={value} onChange={(event) => {
          const params = editTextField(slide.params, keys, event.target.value)
          setDraft({ ...draft, slides: draft.slides.map((entry) => entry.id === slide.id ? { ...entry, params } : entry) })
        }}/></label>))}
      <button disabled={busy || draft === deck} onClick={() => onSave(draft)}>{ko.save}</button>
    </div>}
    <div><button className="primary" disabled={busy} onClick={onPublish}>{ko.approve}</button></div>
  </section>
}
