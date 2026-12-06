import { readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { app, BrowserWindow, ipcMain, Menu, nativeImage, safeStorage, Tray } from 'electron'
import { createTrackingWindow } from './electron/tracker.ts'
import { startEngine } from './engine/service.ts'
import type { SceneCatalog } from '@short-cut/schema'
import { compositorAssetsPath, devResourcesPath, enginePaths, soundAssetsPath } from './engine/paths.ts'
import { composeCredentials } from './engine/compose/credentials.ts'
import { loadComposeSettings, makeProviders } from './engine/compose/settings.ts'
import { ApiError } from './engine/errors.ts'
import { errorResponse, invokeEngineRoute } from './engine/transport.ts'
import { requestChannel, updateChannel } from '../shared/api.ts'
import trayIconPath from './tray.png?asset'

declare const __SHORTCUT_CLI_RELEASE_APPROVED__: boolean

let window: BrowserWindow | undefined
let tray: Tray
let background = process.argv.includes('--background')
let startup: ReturnType<typeof startEngine> | undefined
let shuttingDown = false
let cleanedUp = false

function openWindow(): void {
  background = false
  if (window) {
    if (window.isMinimized()) window.restore()
    if (process.platform === 'darwin') app.focus({ steal: true })
    window.focus()
    return
  }

  void app.dock?.show()
  window = new BrowserWindow({
    width: 640,
    height: 400,
    webPreferences: {
      contextIsolation: true, nodeIntegration: false, sandbox: true,
      preload: join(__dirname, '../preload/index.js'),
    },
  })
  window.webContents.on('will-navigate', (event) => event.preventDefault())
  window.webContents.setWindowOpenHandler(() => ({ action: 'deny' }))
  window.on('closed', () => { window = undefined })

  const devUrl = process.env.ELECTRON_RENDERER_URL
  if (devUrl) {
    void window.loadURL(devUrl)
  } else {
    void window.loadFile(join(__dirname, '../renderer/index.html'))
  }
}

async function startEngineHost(): Promise<void> {
  const resourcesDirectory = app.isPackaged ? process.resourcesPath : devResourcesPath(app.getAppPath())
  const catalog: SceneCatalog | undefined = await readFile(join(compositorAssetsPath(resourcesDirectory, app.isPackaged), 'catalog.json'), 'utf8')
    .then((data) => JSON.parse(data)).catch(() => undefined)
  const dataDirectory = app.getPath('userData')
  const paths = enginePaths(dataDirectory)
  const credentials = composeCredentials(paths.composeCredentials, {
    usable: () => safeStorage.isEncryptionAvailable() &&
      (process.platform !== 'linux' || safeStorage.getSelectedStorageBackend() !== 'basic_text'),
    encrypt: (key) => safeStorage.encryptString(key),
    decrypt: (encrypted) => safeStorage.decryptString(encrypted),
  })
  const settings = await loadComposeSettings(paths.composeSettings).catch(() => ({}))
  startup = startEngine({
    composition: makeProviders(settings, credentials, !app.isPackaged || __SHORTCUT_CLI_RELEASE_APPROVED__),
    dataDirectory, engineVersion: app.getVersion(),
    resourcesDirectory, openTrackingWindow: createTrackingWindow(resourcesDirectory),
    rendering: catalog && {
      catalog, sceneDirectory: compositorAssetsPath(resourcesDirectory, app.isPackaged), outputDir: join(app.getPath('videos'), 'short-cut'),
      soundDirectory: soundAssetsPath(resourcesDirectory, app.isPackaged),
      worker: { executable: process.execPath, appPath: app.isPackaged ? undefined : app.getAppPath() },
    },
  })
  try {
    const engine = await startup
    engine.onJobUpdate((job) => {
      if (window && !window.webContents.isDestroyed()) window.webContents.send(updateChannel, job)
    })
  } catch {
    console.error('엔진을 시작하지 못했습니다.')
    app.quit()
    return
  }
  if (shuttingDown) return
  Menu.setApplicationMenu(null)
  const icon = nativeImage.createFromPath(trayIconPath)
  if (process.platform === 'darwin') icon.setTemplateImage(true)
  tray = new Tray(icon)
  tray.setToolTip('short-cut')
  tray.setContextMenu(Menu.buildFromTemplate([
    { label: '창 열기', click: openWindow },
    { label: '종료', click: () => app.quit() },
  ]))
  if (background) app.dock?.hide()
  else openWindow()
}

if (process.argv.includes('--shortcut-render-worker')) {
  app.disableHardwareAcceleration()
  void import('./electron/render/worker-entry.ts').then(({ startRenderWorker }) => startRenderWorker())
} else if (!app.requestSingleInstanceLock()) {
  app.quit()
} else {
  ipcMain.handle(requestChannel, async (event, method, path, body) => {
    if (!window || event.sender !== window.webContents || event.senderFrame !== window.webContents.mainFrame) {
      return errorResponse(new ApiError(403, 'forbidden_origin', '앱 화면에서 요청해 주세요.'))
    }
    try {
      const engine = await startup
      if (!engine) throw new ApiError(503, 'internal', '엔진을 준비하는 중입니다.', true)
      return await invokeEngineRoute(engine.route, method, path, body)
    } catch (cause) {
      return errorResponse(cause)
    }
  })
  app.on('second-instance', (_event, argv) => {
    if (!shuttingDown && !argv.includes('--background')) openWindow()
  })
  app.on('activate', () => {
    if (!shuttingDown && !background) openWindow()
  })
  app.on('window-all-closed', () => {
    // 창을 닫아도 트레이와 엔진 호스트는 계속 실행된다.
  })
  app.on('before-quit', (event) => {
    if (!startup || cleanedUp) return
    event.preventDefault()
    if (shuttingDown) return
    shuttingDown = true
    void startup.then((engine) => engine.stop()).catch(() => {
      console.error('엔진 종료 중 오류가 발생했습니다.')
    }).finally(() => {
      cleanedUp = true
      app.quit()
    })
  })
  void app.whenReady().then(startEngineHost)
}
