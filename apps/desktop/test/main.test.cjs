const assert = require('node:assert/strict')
const { createRequire } = require('node:module')
const { EventEmitter } = require('node:events')
const { readFileSync } = require('node:fs')
const { mkdtemp, rm } = require('node:fs/promises')
const { tmpdir } = require('node:os')
const path = require('node:path')
const { test } = require('node:test')
const { setTimeout: delay } = require('node:timers/promises')
const { runInNewContext } = require('node:vm')

const mainDirectory = path.resolve(__dirname, '../out/main')

async function launchMain(t, hasLock, background = false) {
  const app = new EventEmitter()
  const directory = await mkdtemp(path.join(tmpdir(), 'short-cut-main-'))
  const windows = []
  let menu
  let quit = false

  Object.assign(app, {
    requestSingleInstanceLock: () => hasLock,
    whenReady: () => Promise.resolve(),
    getPath: () => directory,
    getAppPath: () => path.resolve(mainDirectory, '../..'),
    getVersion: () => '0.1.0',
    quit: () => {
      let prevented = false
      app.emit('before-quit', { preventDefault: () => { prevented = true } })
      if (!prevented) quit = true
    },
  })
  t.after(async () => {
    if (!quit) app.quit()
    await until(() => quit)
    await rm(directory, { recursive: true, force: true })
  })

  class BrowserWindow extends EventEmitter {
    constructor() {
      super()
      this.webContents = Object.assign(new EventEmitter(), {
        setWindowOpenHandler() {},
      })
      windows.push(this)
    }

    focus() { this.focused = true }
    isMinimized() { return this.minimized === true }
    restore() { this.minimized = false }
    loadFile() { return Promise.resolve() }
  }

  const electron = {
    app,
    BrowserWindow,
    ipcMain: { handle() {} },
    protocol: { registerSchemesAsPrivileged() {}, handle() {} },

    Menu: {
      setApplicationMenu() {},
      buildFromTemplate: (items) => items,
    },
    nativeImage: {
      createFromPath: () => ({ setTemplateImage() {} }),
    },
    Tray: class {
      setToolTip() {}
      setContextMenu(items) { menu = items }
    },
  }

  const bundle = path.join(mainDirectory, 'index.js')
  const mockedRequire = createRequire(bundle)
  runInNewContext(readFileSync(bundle, 'utf8'), {
    require: (name) => name === 'electron' ? electron : mockedRequire(name),
    __dirname: mainDirectory,
    process: { pid: process.pid, env: {}, platform: 'win32', argv: background ? ['--background'] : [] },
    Buffer,
    URL,
    console,
    setTimeout,
    clearTimeout,
  })
  if (hasLock) await until(() => menu)

  return { app, windows, menu, hasQuit: () => quit }
}

async function until(predicate) {
  for (let attempt = 0; attempt < 100; attempt++) {
    if (predicate()) return
    await delay(5)
  }
  assert.fail('Electron 수명 주기가 제시간에 완료되지 않았습니다.')
}

test('창을 닫아도 유지되고 트레이 메뉴에서 다시 열거나 종료할 수 있다', async (t) => {
  const { app, windows, menu, hasQuit } = await launchMain(t, true)
  assert.equal(windows.length, 1)
  windows[0].emit('closed')
  if (!app.emit('window-all-closed')) app.quit()
  assert.equal(hasQuit(), false)
  assert.deepEqual(Array.from(menu, ({ label }) => label), ['창 열기', '종료'])
  menu[0].click()
  assert.equal(windows.length, 2)
  menu[1].click()
  await until(hasQuit)
  assert.equal(hasQuit(), true)
})

test('중복 실행은 종료되고 기존 창은 복원되어 포커스를 받는다', async (t) => {
  const primary = await launchMain(t, true)
  primary.windows[0].minimized = true
  primary.app.emit('second-instance', {}, [])
  assert.equal(primary.windows.length, 1)
  assert.equal(primary.windows[0].minimized, false)
  assert.equal(primary.windows[0].focused, true)

  const secondary = await launchMain(t, false)
  assert.equal(secondary.windows.length, 0)
  assert.equal(secondary.hasQuit(), true)
})

test('백그라운드 실행은 트레이만 띄우고 정상 실행 요청에 창을 연다', async (t) => {
  const { app, windows, menu } = await launchMain(t, true, true)
  assert.equal(windows.length, 0)
  assert.equal(menu.length, 2)
  app.emit('second-instance', {}, ['--background'])
  assert.equal(windows.length, 0)
  app.emit('second-instance', {}, [])
  assert.equal(windows.length, 1)
})
