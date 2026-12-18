import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import type { Health, SceneCatalog } from '@short-cut/schema'
import { userFontIds } from '../shared/workflow.ts'
import type { ProviderStatus, Settings, UpdateStatus, UserFontId, UserFontState } from '../shared/workflow.ts'
import { LookPicker } from './reel-review.tsx'
import { ko } from './strings.ko.ts'
import type { WorkflowApi } from './workflow.ts'
import { version as desktopVersion } from '../../package.json'

type Props = {
  value: Settings; catalog: SceneCatalog; api: WorkflowApi; busy: boolean;
  openWhatsNew: boolean;
  fonts: UserFontState;
  setFonts: (state: UserFontState) => void;
  change: (patch: Omit<Partial<Settings>, 'consentAt'> & { consentAt?: 'accepted' | null }) => void;
  setKey: (id: string, key: string | null, changed: () => void) => void;
}
export function Preferences({ value, catalog, api, busy, openWhatsNew, fonts, setFonts, change, setKey }: Props) {
  const [providers, setProviders] = useState<ProviderStatus[]>([])
  const [health, setHealth] = useState<Health>()
  const [diagnostics, setDiagnostics] = useState('')
  useEffect(() => {
    if (openWhatsNew) document.getElementById('whats-new')?.focus()
  }, [openWhatsNew])
  const counts = catalog.releaseCounts
  const [fontBusy, setFontBusy] = useState(false)
  const [fontMessage, setFontMessage] = useState('')
  async function changeFont(action: 'install' | 'remove', id: UserFontId) {
    setFontBusy(true)
    setFontMessage('')
    try {
      const result = await window.shortcut.desktop.changeFont(action, id)
      if (!result) return
      setFonts(result.state)
      if (result.error === 'missing' && result.missing) {
        setFontMessage(ko.fonts.missing(result.missing.slice(0, 16).join('·'), result.missing.length - 16))
      } else if (result.error) {
        setFontMessage(result.error === 'invalid' ? ko.fonts.invalid : ko.fonts.storage)
      }
    } catch { setFontMessage(ko.fonts.storage) }
    finally { setFontBusy(false) }
  }
  async function openDiagnostic(action: 'notices' | 'report') {
    const result = await window.shortcut.desktop.act(action).catch(() => false)
    setDiagnostics(result === false ? ko.reportFailed : result && action === 'report' ? ko.reportSaved : '')
  }
  const [update, setUpdate] = useState<UpdateStatus>()
  const [updateBusy, setUpdateBusy] = useState(false)
  async function requestUpdate(action: 'check' | 'install') {
    try {
      const next = await api.request<UpdateStatus>('POST', '/v1/update', { action })
      setUpdateBusy(next.phase === 'busy')
      if (next.phase !== 'busy') setUpdate(next)
    } catch { setUpdate({ phase: 'failed' }) }
  }
  const [refresh, setRefresh] = useState(0)
  useEffect(() => {
    let live = true
    const load = () => { void api.request<ProviderStatus[]>('GET', '/v1/providers')
      .then((data) => { if (live) setProviders(data) }).catch(() => undefined) }
    const checkUpdate = () => void api.request<UpdateStatus>('GET', '/v1/update')
      .then((data) => { if (live) setUpdate(data) }).catch(() => undefined)
    load()
    checkUpdate()
    const updates = setInterval(checkUpdate, 1000)
    const timer = setInterval(load, 1000)
    void api.request<Health>('GET', '/v1/health').then((data) => { if (live) setHealth(data) }).catch(() => undefined)
    return () => { live = false; clearInterval(timer); clearInterval(updates) }
  }, [api, refresh])
  function swap(index: number, offset: -1 | 1) {
    const other = index + offset
    if (other < 0 || other >= value.priority.length) return
    const next = value.priority.slice()
    ;[next[index], next[other]] = [next[other], next[index]]
    change({ priority: next })
  }
  function submit(id: string, event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const input = event.currentTarget.elements.namedItem('credential') as HTMLInputElement
    const key = input.value.trim()
    input.value = ''
    if (key) setKey(id, key, () => setRefresh((current) => current + 1))
  }
  return <section><h1>{ko.settings}</h1><section className="panel"><h2>{ko.ai}</h2><h3>{ko.priority}</h3>
    <ol className="providers stack">{value.priority.map((id, index) => {
      const provider = providers.find((entry) => entry.id === id)
      const name = ko.providers[id as keyof typeof ko.providers] ?? id
      return <li key={id} className="stack">
        <div className="row"><strong>{name}</strong><small>{ko.statuses[provider?.status ?? 'checking']}</small>
          <button disabled={busy || !index} aria-label={`${name} ${ko.priorityUp}`} onClick={() => swap(index, -1)}>{ko.priorityUp}</button>
          <button disabled={busy || index === value.priority.length - 1} aria-label={`${name} ${ko.priorityDown}`} onClick={() => swap(index, 1)}>{ko.priorityDown}</button></div>
        {id.endsWith('-api') && <form className="row" onSubmit={(event) => submit(id, event)}>
          <label>{name} {ko.key}<input type="password" name="credential" maxLength={1024} autoComplete="off"
            placeholder={provider?.masked ?? ko.keyPlaceholder}/></label>
          <button type="submit" disabled={busy}>{ko.storeKey}</button>
          <button type="button" disabled={busy || !provider?.masked} onClick={() => setKey(id, null, () => setRefresh((current) => current + 1))}>{ko.removeKey}</button>
        </form>}
        {provider?.unreadable && <p role="status">{ko.keyUnreadable}</p>}
      </li>
    })}</ol>
    <div className="row"><strong>{ko.consent}</strong><span>{value.consentAt ? new Date(value.consentAt).toLocaleString('ko-KR') : ko.noConsent}</span>
      <button disabled={busy || !value.consentAt} onClick={() => change({ consentAt: null })}>{ko.revoke}</button></div>
  </section>
  <section className="panel"><h2>{ko.result}</h2><div className="row"><strong>{ko.outputDir}</strong><span className="path">{value.outputDir}</span>
    <button disabled={busy} onClick={() => void window.shortcut.desktop.choose('directory').then((path) => { if (path) change({ outputDir: path }) })}>
      {ko.directory}</button></div>
    <fieldset><legend>{ko.fps}</legend><div className="row">{([30, 60] as const).map((fps) =>
      <button key={fps} disabled={busy} aria-pressed={value.fps === fps} onClick={() => change({ fps })}>{ko.frameRate(fps)}</button>)}</div></fieldset>
    <fieldset><legend>{ko.look}</legend><LookPicker catalog={catalog} current={value.look} select={(look) => { if (!busy) change({ look }) }}/></fieldset>
    <div className="row">
      <label>{ko.accentColor}<input type="color" disabled={busy}
        value={value.accent ?? catalog.looks.find(({ id }) => id === value.look)?.accent ?? '#FFE14D'}
        onChange={(event) => change({ accent: event.target.value })}/></label>
      <button disabled={busy || !value.accent} onClick={() => change({ accent: null })}>{ko.resetAccent}</button>
    </div>
    <label className="row"><input type="checkbox" checked={value.sfx} disabled={busy} onChange={(event) => change({ sfx: event.target.checked })}/>{ko.sfx}</label>
  </section>
  <section className="panel"><h2>{ko.transcription}</h2>
    <label>{ko.model}<select disabled={busy} value={value.model} onChange={(event) => change({ model: event.target.value as Settings['model'] })}>
      <option value="medium">{ko.models.medium}</option><option value="small">{ko.models.small}</option>
    </select></label>
    {health && health.runtime.models[value.model === 'medium' ? 'whisperMedium' : 'whisperSmall'] !== 'ready' && <p>{ko.errors.runtime_missing}</p>}
  </section>
  <section className="panel" aria-labelledby="font-settings"><h2 id="font-settings">{ko.fonts.title}</h2>
    <div className="font-table"><table>
      <thead><tr>{ko.fonts.columns.map((label) => <th key={label} scope="col">{label}</th>)}</tr></thead>
      <tbody>{userFontIds.map((id) => {
        const [name, fallback] = ko.fonts.rows[id]
        return <tr key={id}><th scope="row" id={`font-${id}`}>{name}</th><td>{fallback}</td><td>
          {fonts.files[id] && <p className="path">{fonts.files[id]}</p>}
          <div className="row"><button disabled={busy || fontBusy} aria-describedby={`font-${id}`}
            onClick={() => void changeFont('install', id)}>{ko.fonts.install}</button>
          {fonts.files[id] && <button disabled={busy || fontBusy} aria-describedby={`font-${id}`}
            onClick={() => void changeFont('remove', id)}>{ko.fonts.remove}</button>}</div>
        </td></tr>
      })}</tbody>
    </table></div>
    <p>{ko.fonts.note}</p>
    {fontMessage && <p className="error" role="alert">{fontMessage}</p>}
  </section>
  <section className="panel" aria-label={ko.about}><h2>{ko.about}</h2>
    <div><h3>{ko.productVersion(health?.engineVersion ?? desktopVersion)}</h3><p>{ko.productIntro}</p></div>
    <div><h3 id="whats-new" tabIndex={-1}>{ko.whatsNew}</h3>
      {counts && <p>{ko.releaseFeatures(counts.motion, counts.effects, counts.sets, counts.looks, counts.templates, counts.sounds)}</p>}</div>
    <div className="row">
      <button onClick={() => void openDiagnostic('notices')}>{ko.openNotices}</button>
      <button onClick={() => void openDiagnostic('report')}>{ko.report}</button>
      <button onClick={() => void window.shortcut.desktop.act('logs')}>{ko.logs}</button>
    </div>{diagnostics && <p role="status">{diagnostics}</p>}
    {update && <section aria-label={ko.updateLabel}><h3>{ko.updateLabel}</h3>
      <p role="status">{ko.updateStates[updateBusy ? 'busy' : update.phase]} {update.version}</p>
      {update.phase === 'downloading' && <progress max={100} value={update.percent}/>}
      {update.phase === 'ready'
        ? <div><button onClick={() => void requestUpdate('install')}>{ko.updateInstall}</button></div>
        : update.phase !== 'disabled' && <div><button disabled={['checking', 'downloading', 'installing'].includes(update.phase)}
          onClick={() => void requestUpdate('check')}>{ko.updateCheck}</button></div>}
    </section>}
  </section></section>
}
