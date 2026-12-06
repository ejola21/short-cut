import { useEffect, useState } from 'react'
import type { SetupStatus } from '../shared/workflow.ts'
import type { WorkflowApi } from './workflow.ts'
import { ko } from './strings.ko.ts'

export function useSetup(api: WorkflowApi) {
  const [setup, setSetup] = useState<SetupStatus>()
  useEffect(() => {
    let live = true
    const refresh = () => void api.request<SetupStatus>('GET', '/v1/setup').then((result) => { if (live) setSetup(result) }).catch(() => undefined)
    refresh()
    const timer = setInterval(refresh, 500)
    return () => { live = false; clearInterval(timer) }
  }, [api])
  return { setup, setSetup }
}

export function SetupPanel({ api, status, change, browse }: { api: WorkflowApi; status: SetupStatus;
  change: (next: SetupStatus) => void; browse: () => void }) {
  const [working, setWorking] = useState(false)
  const workingNow = working || status.phase === 'checking'
  async function post(action: 'start' | 'pause' | 'path') {
    setWorking(true)
    try {
      if (action === 'path') {
        const directory = await window.shortcut.desktop.choose('directory')
        if (directory) change(await api.request('POST', '/v1/setup/path', { directory }))
      } else change(await api.request('POST', '/v1/setup', { action }))
    } catch { change({ ...status, phase: status.phase === 'path' ? 'path' : 'failed', error: status.phase === 'path' ? 'path' : 'network' }) }
    finally { setWorking(false) }
  }
  return <section className="panel">
    <h1>{ko.setupTitle}</h1>
    <p>{ko.productIntro}</p>
    <p role="status">{status.error ? ko.setupErrors[status.error] : ko.setupPhases[status.phase]}</p>
    {status.phase !== 'path' && <>
      <label>{ko.setupDownload(status.bytes, status.total)}<progress max={status.total} value={status.bytes}/></label>
      {status.remaining !== undefined && <p>{ko.setupRemaining(status.remaining)}</p>}
    </>}
    <div className="row">
      {status.phase === 'path' ? <button className="primary" disabled={working} onClick={() => void post('path')}>{ko.directory}</button>
        : status.phase === 'downloading' ? <button disabled={working} onClick={() => void post('pause')}>{ko.setupPause}</button>
        : <button className="primary" disabled={workingNow} onClick={() => void post('start')}>{status.phase === 'paused' ? ko.setupResume : ko.setupStart}</button>}
      {status.phase !== 'path' && <button onClick={browse}>{ko.setupBrowse}</button>}
    </div>
  </section>
}
