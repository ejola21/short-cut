import { contextBridge, ipcRenderer } from 'electron'
import type { IpcRendererEvent } from 'electron'
import { requestChannel, updateChannel } from '../shared/api.ts'
import type { ShortcutApi } from '../shared/api.ts'
import type { Job } from '../main/engine/types.ts'

const api: ShortcutApi = {
  request: (method, path, body) => ipcRenderer.invoke(requestChannel, method, path, body),
  onJobUpdate(callback) {
    const listener = (_event: IpcRendererEvent, job: Job) => callback(job)
    ipcRenderer.on(updateChannel, listener)
    return () => { ipcRenderer.off(updateChannel, listener) }
  },
}

contextBridge.exposeInMainWorld('shortcut', { api })
