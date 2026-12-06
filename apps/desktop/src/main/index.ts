import { join } from 'node:path'
import { app, BrowserWindow, Menu, nativeImage, Tray } from 'electron'
import trayIconPath from './tray.png?asset'

let window: BrowserWindow | undefined
let tray: Tray

function openWindow(): void {
  if (window) {
    if (window.isMinimized()) window.restore()
    if (process.platform === 'darwin') app.focus({ steal: true })
    window.focus()
    return
  }

  window = new BrowserWindow({ width: 640, height: 400 })
  window.on('closed', () => { window = undefined })

  const devUrl = process.env.ELECTRON_RENDERER_URL
  if (devUrl) {
    void window.loadURL(devUrl)
  } else {
    void window.loadFile(join(__dirname, '../renderer/index.html'))
  }
}

function startEngineHost(): void {
  Menu.setApplicationMenu(null)
  const icon = nativeImage.createFromPath(trayIconPath)
  if (process.platform === 'darwin') icon.setTemplateImage(true)
  tray = new Tray(icon)
  tray.setToolTip('short-cut')
  tray.setContextMenu(Menu.buildFromTemplate([
    { label: '창 열기', click: openWindow },
    { label: '종료', click: () => app.quit() },
  ]))
  openWindow()
}

if (!app.requestSingleInstanceLock()) {
  app.quit()
} else {
  app.on('second-instance', openWindow)
  app.on('activate', openWindow)
  app.on('window-all-closed', () => {
    // 창을 닫아도 트레이와 엔진 호스트는 계속 실행된다.
  })
  void app.whenReady().then(startEngineHost)
}
