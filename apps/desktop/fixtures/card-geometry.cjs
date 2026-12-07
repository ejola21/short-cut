const { app } = require('electron')
const assert = require('node:assert/strict')
const { resolve } = require('node:path')
const { openCompositor } = require('../out/main/compositor.js')

app.disableHardwareAcceleration()
app.commandLine.appendSwitch('force-device-scale-factor', '1')
app.setPath('userData', process.argv[2])
app.on('window-all-closed', () => {})

app.whenReady().then(async () => {
  const output = { width: 1080, height: 1350 }
  const root = resolve(__dirname, '../../..')
  const compositor = await openCompositor(root, output, new AbortController().signal)
  const cards = compositor.catalog.scenes.filter(({ kind }) => kind === 'card')
  assert.equal(cards.length, 9)
  const phrase = '한글 표현을 문장 안에서 소리 내어 읽고 영어로 상황에 맞게 바꾸어 연습해 보세요. We can take a little more time to practice this expression together.'
  function extend(value) {
    if (Array.isArray(value)) return value.map(extend)
    if (typeof value === 'object') return Object.fromEntries(Object.entries(value).map(([key, item]) => [key, key === 'side' ? item : extend(item)]))
    return phrase
  }
  try {
    for (const { id: preset } of compositor.catalog.looks) for (const scene of cards) {
      const defaults = Object.fromEntries(Object.entries(scene.options.properties).map(([name, value]) => [name, value.default]))
      const params = extend(defaults)
      const { warnings } = await compositor.setup({ kind: 'card', seed: 0, output, theme: { preset },
        items: [{ id: 'glyph', sceneId: scene.id, start: 0, end: 1, params: defaults }] })
      assert.deepEqual(warnings, [], `${scene.id}/${preset}`)
      const regions = await compositor.window.webContents.executeJavaScript(`(async ({ module, params }) => {
        const { create } = await import(module)
        const root = document.createElement('section')
        Object.assign(root.style, { position: 'absolute', inset: '0' })
        document.body.append(root)
        const scene = create(root, { params })
        await scene.ready
        scene.seek(0)
        const regions = [...root.querySelectorAll('[data-card-text]')].map((node) => {
          const range = document.createRange()
          range.selectNodeContents(node)
          const boxes = [...range.getClientRects()].map(({ left, top, right, bottom }) => ({ left, top, right, bottom }))
          return { clipped: node.scrollWidth > node.clientWidth + 1 || node.scrollHeight > node.clientHeight + 1, boxes,
            width: [node.scrollWidth, node.clientWidth], height: [node.scrollHeight, node.clientHeight] }
        })
        root.remove()
        return regions
      })(${JSON.stringify({ module: `/scenes/${scene.directory}/${scene.module}`, params })})`)
      assert.ok(regions.length >= 2, `${scene.id}/${preset}`)
      for (const region of regions) {
        assert.equal(region.clipped, false, `${scene.id}/${preset} ${JSON.stringify(region)}`)
        for (const box of region.boxes) {
          assert.ok(box.left >= 64.8 && box.right <= 1015.2 && box.top >= 81 && box.bottom <= 1269,
            `${scene.id}/${preset} ${JSON.stringify(box)}`)
        }
      }
    }
  } finally { compositor.close() }
}).then(() => app.exit(0), (error) => { console.error(error); app.exit(1) })
