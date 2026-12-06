import { BrowserWindow, app } from 'electron'
import type { Job } from '@short-cut/schema'
import { ko } from '../../renderer/strings.ko.ts'

export function openRenderedResult(job: Job) {
  const video = job.type === 'render'
  const artifact = job.artifacts?.find(({ kind, label }) => video ? kind === 'video' : kind === 'image' && label === '한눈에보기')
  if (!artifact) return
  const title = video ? ko.finalVideo : ko.cardsOverview
  const source = 'sc-media://project/?path=' + encodeURIComponent(artifact.path)
  const view = new BrowserWindow({
    title, width: 620, height: 780, show: false,
    webPreferences: { sandbox: true, contextIsolation: true, nodeIntegration: false },
  })
  view.webContents.setWindowOpenHandler(() => ({ action: 'deny' }))
  view.webContents.on('will-navigate', (event) => event.preventDefault())
  view.once('ready-to-show', () => {
    void app.dock?.show()
    view.show()
  })
  const body = video ? `<video aria-label="${title}" controls autoplay src="${source}"></video>`
    : `<img alt="${title}" src="${source}">`
  const html = `<!doctype html><html lang="ko"><meta charset="utf-8"><title>${title}</title>
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; media-src sc-media:; img-src sc-media:">
<style>body{margin:0;background:#161616;display:grid;place-items:center;height:100vh}video,img{max-height:100vh;max-width:100vw}</style>${body}`
  void view.loadURL('data:text/html;charset=utf-8,' + encodeURIComponent(html)).catch(() => view.close())
  return job.exportPath ?? artifact.path
}
