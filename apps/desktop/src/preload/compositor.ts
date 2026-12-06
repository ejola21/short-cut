import { ipcRenderer } from 'electron'

ipcRenderer.once('compositor:port', (event) => {
  window.postMessage('compositor:port', window.location.origin, event.ports)
})
