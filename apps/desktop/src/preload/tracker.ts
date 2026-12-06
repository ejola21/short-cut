import { ipcRenderer } from 'electron'

ipcRenderer.once('tracker:port', (event) => {
  window.postMessage('tracker:port', window.location.origin, event.ports)
})
