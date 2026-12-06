const assert = require('node:assert/strict')
const { EventEmitter } = require('node:events')
const { readFileSync } = require('node:fs')
const path = require('node:path')
const { test } = require('node:test')
const { runInNewContext } = require('node:vm')

const mainDirectory = path.resolve(__dirname, '../out/main')

async function launchMain(hasLock) {
  const app = new EventEmitter()
  const windows = []
  let menu
  let quit = false

  Object.assign(app, {
    requestSingleInstanceLock: () => hasLock,
    whenReady: () => Promise.resolve(),
    quit: () => { quit = true },
  })

  class BrowserWindow extends EventEmitter {
    constructor() {
      super()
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

  runInNewContext(readFileSync(path.join(mainDirectory, 'index.js'), 'utf8'), {
    require: (name) => name === 'electron' ? electron : require(name),
    __dirname: mainDirectory,
    process: { env: {}, platform: 'win32' },
  })
  await Promise.resolve()

  return { app, windows, menu, hasQuit: () => quit }
}

test('창을 닫아도 유지되고 트레이 메뉴에서 다시 열거나 종료할 수 있다', async () => {
  const { app, windows, menu, hasQuit } = await launchMain(true)
  assert.equal(windows.length, 1)
  windows[0].emit('closed')
  if (!app.emit('window-all-closed')) app.quit()
  assert.equal(hasQuit(), false)
  assert.deepEqual(Array.from(menu, ({ label }) => label), ['창 열기', '종료'])
  menu[0].click()
  assert.equal(windows.length, 2)
  menu[1].click()
  assert.equal(hasQuit(), true)
})

test('중복 실행은 종료되고 기존 창은 복원되어 포커스를 받는다', async () => {
  const primary = await launchMain(true)
  primary.windows[0].minimized = true
  primary.app.emit('second-instance')
  assert.equal(primary.windows.length, 1)
  assert.equal(primary.windows[0].minimized, false)
  assert.equal(primary.windows[0].focused, true)

  const secondary = await launchMain(false)
  assert.equal(secondary.windows.length, 0)
  assert.equal(secondary.hasQuit(), true)
})
