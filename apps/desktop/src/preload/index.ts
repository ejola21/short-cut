import { contextBridge, ipcRenderer, webUtils } from 'electron'
import type { IpcRendererEvent } from 'electron'
import { desktopChannel, requestChannel, updateChannel } from '../shared/api.ts'
import type { ShortcutApi, ShortcutBridge } from '../shared/api.ts'
import type { Job } from '@short-cut/schema'

const api: ShortcutApi = {
  request: (method, path, body) => ipcRenderer.invoke(requestChannel, method, path, body),
  onJobUpdate(callback) {
    const listener = (_event: IpcRendererEvent, job: Job) => callback(job)
    ipcRenderer.on(updateChannel, listener)
    return () => { ipcRenderer.off(updateChannel, listener) }
  },
}

const shortcut: ShortcutBridge = {
  api,
  media: { url: (path) => `sc-media://project/?path=${encodeURIComponent(path)}` },
  desktop: {
    filePath: (file) => webUtils.getPathForFile(file),
    choose: (action) => ipcRenderer.invoke(desktopChannel, action),
    userFonts: () => ipcRenderer.invoke(desktopChannel, 'list-fonts'),
    changeFont: (action, id) => ipcRenderer.invoke(desktopChannel, action === 'install' ? 'install-font' : 'remove-font', id),
    act: (action, id) => ipcRenderer.invoke(desktopChannel, action, id),
  },
}
contextBridge.exposeInMainWorld('shortcut', shortcut)
