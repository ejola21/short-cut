import { workerMode } from './engine/render/worker-mode.ts'
import { readFile, readdir, mkdir, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { app, BrowserWindow, clipboard, dialog, ipcMain, Menu, nativeImage, protocol, safeStorage, shell, Tray } from 'electron'
import { openRenderedResult } from './electron/open-result.ts'
import { checkFont } from './electron/check-font.ts'
import { connectUpdates } from './electron/update.ts'
import { createEyeWindow, createTrackingWindow } from './electron/tracker.ts'
import { startEngine } from './engine/service.ts'
import type { SceneCatalog } from '@short-cut/schema'
import { compositorAssetsPath, devResourcesPath, enginePaths, nativePaths, soundAssetsPath } from './engine/paths.ts'
import { composeCredentials } from './engine/compose/credentials.ts'
import { createDesktopSettings } from './engine/settings-ui.ts'
import { createUserFonts } from './engine/render/user-fonts.ts'
import { bundledAssets, projectMedia } from './electron/media.ts'
import { isId } from './engine/types.ts'
import { dirname, extname } from 'node:path'
import { ApiError } from './engine/errors.ts'
import { errorResponse, invokeEngineRoute } from './engine/transport.ts'
import { desktopChannel, requestChannel, updateChannel } from '../shared/api.ts'
import { userFontIds } from '../shared/workflow.ts'
import { problemReport } from './engine/install/problem-report.ts'
import { createSetup, emptySetup } from './engine/install/setup.ts'
import { selectStorage, writeTest } from './engine/install/storage.ts'
import { readJson, writeJson } from './engine/files.ts'
import { ko } from '../renderer/strings.ko.ts'
import trayIconPath from './tray.png?asset'

declare const __SHORTCUT_CLI_RELEASE_APPROVED__: boolean

let window: BrowserWindow | undefined
let tray: Tray
let background = process.argv.includes('--background')
let startup: ReturnType<typeof startEngine> | undefined
let shuttingDown = false
let cleanedUp = false
let updater: ReturnType<typeof connectUpdates>
let setup: ReturnType<typeof createSetup> | undefined
let storage: string | undefined
let waitingForPath = false
let uiSettings: Awaited<ReturnType<typeof createDesktopSettings>> | undefined
let userFonts: Awaited<ReturnType<typeof createUserFonts>> | undefined

protocol.registerSchemesAsPrivileged([
  { scheme: 'sc-media', privileges: { standard: true, secure: true, stream: true, supportFetchAPI: true } },
  { scheme: 'sc-assets', privileges: { standard: true, secure: true, corsEnabled: true, supportFetchAPI: true } },
])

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
    width: 1040,
    height: 780,
    minWidth: 560,
    minHeight: 540,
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
  const profile = app.getPath('userData')
  const choice = await readJson<{ directory: string }>(enginePaths(profile).storageChoice).catch(() => undefined)
  storage = await selectStorage(profile, choice?.directory)
  waitingForPath = !storage
  if (!storage) { openWindow(); return }
  const dataDirectory = storage
  const resourcesDirectory = app.isPackaged ? process.resourcesPath : devResourcesPath(app.getAppPath())
  const catalog: SceneCatalog | undefined = await readFile(join(compositorAssetsPath(resourcesDirectory, app.isPackaged), 'catalog.json'), 'utf8')
    .then((data) => JSON.parse(data)).catch(() => undefined)
  const paths = enginePaths(dataDirectory)
  const credentials = composeCredentials(paths.composeCredentials, {
    usable: async () => await safeStorage.isAsyncEncryptionAvailable() &&
      (process.platform !== 'linux' || safeStorage.getSelectedStorageBackend() !== 'basic_text'),
    encrypt: (key) => safeStorage.encryptStringAsync(key),
    decrypt: async (encrypted) => (await safeStorage.decryptStringAsync(encrypted)).result,
  })
  uiSettings = await createDesktopSettings(paths, join(app.getPath('videos'), 'short-cut'), credentials,
    !app.isPackaged || __SHORTCUT_CLI_RELEASE_APPROVED__, app.getVersion() === '0.2.0'
      ? await readdir(paths.projects).then(() => true, () => false)
      : undefined)
  const settings = uiSettings
  userFonts = await createUserFonts(dataDirectory, catalog, checkFont)
  protocol.handle('sc-media', projectMedia(paths.projects))
  protocol.handle('sc-assets', bundledAssets(compositorAssetsPath(resourcesDirectory, app.isPackaged)))
  const nativeEnvironment = app.isPackaged ? {} : process.env
  if (app.isPackaged && process.platform === 'win32') {
    await mkdir(profile, { recursive: true })
    await writeFile(join(profile, 'model-directory.txt'), dirname(nativePaths(dataDirectory, resourcesDirectory, nativeEnvironment).model('medium')), { mode: 0o600 })
  }
  setup = createSetup(paths, nativePaths(dataDirectory, resourcesDirectory, nativeEnvironment), resourcesDirectory,
    () => settings.current.model, process.argv.find((arg) => arg.startsWith('--model-mirror='))?.slice(15), !app.isPackaged)
  const installation = setup
  startup = startEngine({
    nativeEnvironment, modelInstalling: installation.installing,
    narration: { getKey: () => credentials.get('alibaba-tts'), provider: () => settings.current.voiceProvider ?? 'builtin' },
    rights: { getKey: () => credentials.get('youtube-data-api'), outputDir: () => settings.current.outputDir },
    composition: settings.composition, settings: settings.route, openResult: openRenderedResult,
    dataDirectory, engineVersion: app.getVersion(),
    resourcesDirectory, openTrackingWindow: createTrackingWindow(resourcesDirectory),
    rendering: catalog && {
      catalog, sceneDirectory: compositorAssetsPath(resourcesDirectory, app.isPackaged), get outputDir() { return settings.current.outputDir },
      soundDirectory: soundAssetsPath(resourcesDirectory, app.isPackaged),
      openEyeWindow: createEyeWindow(resourcesDirectory),
      worker: { executable: process.execPath, appPath: app.isPackaged ? undefined : app.getAppPath() },
      readFonts: userFonts.snapshot,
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
  if (app.isPackaged) updater = connectUpdates(resourcesDirectory)
  Menu.setApplicationMenu(null)
  const icon = nativeImage.createFromPath(trayIconPath)
  if (process.platform === 'darwin') icon.setTemplateImage(true)
  tray = new Tray(icon)
  tray.setToolTip(ko.trayProduct)
  tray.setContextMenu(Menu.buildFromTemplate([
    { label: ko.trayOpen, click: openWindow },
    { label: ko.trayQuit, click: () => app.quit() },
  ]))
  if (background) app.dock?.hide()
  else openWindow()
}

const renderWorkerMode = workerMode(process.argv)
if (renderWorkerMode) {
  if (renderWorkerMode === 'cpu') app.disableHardwareAcceleration()
  void import('./electron/render/worker-entry.ts').then(({ startRenderWorker }) => startRenderWorker(renderWorkerMode))
} else if (!app.requestSingleInstanceLock()) {
  app.quit()
} else {
  ipcMain.handle(desktopChannel, async (event, action, value) => {
    if (!window || event.sender !== window.webContents || event.senderFrame !== window.webContents.mainFrame) return null
    if (action === 'video' || action === 'directory') {
      const result = await dialog.showOpenDialog(window, action === 'video'
        ? { properties: ['openFile'], filters: [{ name: ko.videoFile, extensions: ['mp4', 'mov', 'm4v', 'webm', 'mkv', 'avi'] }] }
        : { properties: ['openDirectory', 'createDirectory'] })
      return result.filePaths[0] ?? null
    }
    if (action === 'list-fonts') return userFonts?.state() ?? null
    if (action === 'install-font' || action === 'remove-font') {
      const id = userFontIds.find((id) => id === value)
      if (!id || !userFonts) return null
      if (action === 'remove-font') return userFonts.remove(id)
      const files = await dialog.showOpenDialog(window, { properties: ['openFile'],
        filters: [{ name: ko.fonts.fileType, extensions: ['ttf', 'otf'] }] })
      return files.filePaths[0] ? userFonts.install(id, files.filePaths[0]) : null
    }
    if (action === 'logs') return shell.openPath(enginePaths(storage ?? app.getPath('userData')).logs)
    if (action === 'notices') {
      const notices = new BrowserWindow({ parent: window, title: ko.noticesTitle, width: 700, height: 640,
        webPreferences: { sandbox: true, contextIsolation: true, nodeIntegration: false } })
      notices.webContents.setWindowOpenHandler(() => ({ action: 'deny' }))
      notices.webContents.on('will-navigate', (event) => event.preventDefault())
      try {
        await notices.loadFile(join(app.getAppPath(), 'out', 'notices.html'))
        const names = Object.values(userFonts?.state().files ?? {})
        if (names.length) await notices.webContents.executeJavaScript(`(() => {
          const section = document.createElement('section');
          const heading = document.createElement('h2');
          heading.textContent = ${JSON.stringify(ko.fonts.userAdded)};
          const list = document.createElement('ul');
          for (const name of ${JSON.stringify(names)}) {
            const item = document.createElement('li');
            item.textContent = name;
            list.append(item);
          }
          section.append(heading, list);
          document.querySelector('h1').after(section);
        })()`)
        return true
      } catch { notices.close(); return false }
    }
    if (action === 'report') {
      const result = await dialog.showSaveDialog(window, { title: ko.report, defaultPath: 'short-cut-report.zip',
        filters: [{ name: 'ZIP', extensions: ['zip'] }] })
      if (!result.filePath) return null
      try {
        await problemReport(enginePaths(storage ?? app.getPath('userData')).logs, result.filePath, app.getVersion())
        return true
      } catch { return false }
    }
    if (typeof value !== 'string' || !isId(value)) return null
    const engine = await startup
    if (!engine) return null
    const reply = await invokeEngineRoute(engine.route, 'GET', `/v1/jobs/${value}`, undefined)
    if (reply.status !== 200) return null
    const job = reply.body as import('@short-cut/schema').Job
    if (job.status !== 'completed' || !['render', 'cardnews'].includes(job.type)) return null
    const artifact = job.artifacts?.find(({ kind }) => kind === (action === 'copy' ? 'text' : job.type === 'render' ? 'video' : 'image'))
    if (!artifact) return null
    if (action === 'result') return shell.openPath(job.exportPath ? job.type === 'render' ? dirname(job.exportPath) : job.exportPath : dirname(artifact.path))
    if (action === 'copy' && job.type === 'cardnews' && extname(artifact.path) === '.txt') {
      clipboard.writeText(await readFile(artifact.path, 'utf8'))
      return true
    }
    return null
  })
  ipcMain.handle(requestChannel, async (event, method, path, body) => {
    if (!window || event.sender !== window.webContents || event.senderFrame !== window.webContents.mainFrame) {
      return errorResponse(new ApiError(403, 'forbidden_origin', '앱 화면에서 요청해 주세요.'))
    }
    try {
      if (path === '/v1/setup' && method === 'GET') {
        return { status: 200, body: waitingForPath ? emptySetup('medium', 'path') : await setup?.state() ?? emptySetup('medium', 'missing') }
      }
      if (path === '/v1/setup/path' && method === 'POST' && waitingForPath && typeof body?.directory === 'string') {
        const directory = await writeTest(body.directory)
        if (!directory) return { status: 200, body: { ...emptySetup('medium', 'path'), error: 'path' } }
        const profile = app.getPath('userData')
        await mkdir(profile, { recursive: true })
        await writeJson(enginePaths(profile).storageChoice, { directory })
        await startEngineHost()
        return { status: 200, body: await setup?.state() }
      }
      if (path === '/v1/setup' && method === 'POST' && setup && (body?.action === 'start' || body?.action === 'pause')) {
        return { status: 200, body: body.action === 'start' ? setup.start() : setup.pause() }
      }
      if (path === '/v1/update' && method === 'GET') return { status: 200, body: updater?.state() ?? { phase: 'disabled' } }
      if (path === '/v1/update' && method === 'POST' && updater && body?.action === 'check') {
        return { status: 200, body: updater.check() }
      }
      const engine = await startup
      if (!engine) throw new ApiError(503, 'internal', '엔진을 준비하는 중입니다.', true)
      if (path === '/v1/update' && method === 'POST' && updater && body?.action === 'install') {
        const jobs = (await invokeEngineRoute(engine.route, 'GET', '/v1/jobs', undefined)).body as import('@short-cut/schema').Job[]
        const phase = (await setup?.state())?.phase
        if (phase === 'downloading' || phase === 'checking' || jobs.some((job) => ['working', 'input_required'].includes(job.status))) {
          return { status: 200, body: { phase: 'busy' } }
        }
        return { status: 200, body: updater.install() }
      }
      if (method === 'POST' && (path === '/v1/whatif/topics' || path.endsWith('/whatif-story')) &&
          body?.provider !== 'rules' && !uiSettings?.current.consentAt) {
        return errorResponse(new ApiError(403, 'consent_required', 'AI 사용에 동의해 주세요.'))
      }
      if (method === 'POST' && path === '/v1/jobs' && ['whatif-story', 'whatif-topics'].includes(body?.type) &&
          body.input?.provider !== 'rules' && !uiSettings?.current.consentAt) {
        return errorResponse(new ApiError(403, 'consent_required', 'AI 사용에 동의해 주세요.'))
      }
      if (method === 'POST' && path === '/v1/jobs' && body?.type === 'compose' &&
          body.input?.provider !== 'rules' && !uiSettings?.current.consentAt) {
        return errorResponse(new ApiError(403, 'consent_required', 'AI 사용에 동의해 주세요.'))
      }
      if (method === 'POST' && path === '/v1/jobs' && body?.type === 'analyze' && setup &&
          (await setup.state()).phase !== 'ready') {
        return errorResponse(new ApiError(503, 'runtime_missing', '모델 설치를 먼저 완료해 주세요.'))
      }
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
    void startup.then(async (engine) => { await setup?.stop(); await engine.stop() }).catch(() => {
      console.error('엔진 종료 중 오류가 발생했습니다.')
    }).finally(() => {
      cleanedUp = true
      app.quit()
    })
  })
  void app.whenReady().then(startEngineHost)
}
