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
  assert.equal(cards.length, 17)
  const phrase = '한글 표현을 문장 안에서 소리 내어 읽고 영어로 상황에 맞게 바꾸어 연습해 보세요. We can take a little more time to practice this expression together.'
  function extend(value) {
    if (Array.isArray(value)) return value.map(extend)
    if (value && typeof value === 'object') return Object.fromEntries(Object.entries(value).map(([key, item]) => [key, key === 'side' ? item : extend(item)]))
    return typeof value === 'string' ? phrase : value
  }
  try {
    const cases = cards.flatMap((scene) => {
      const defaults = Object.fromEntries(Object.entries(scene.options.properties).map(([name, value]) => [name, value.default]))
      const params = extend(defaults)
      return compositor.catalog.looks.map(({ id: preset }) => ({ scene, params, preset }))
    })
    for (const { deck } of compositor.catalog.templates.filter(({ legacyId }) => legacyId)) {
      for (const [index, slide] of deck.slides.entries()) {
        cases.push({ scene: cards.find(({ id }) => id === slide.cardId), params: slide.params,
          cardGallery: { ...deck.gallery, index, total: deck.slides.length }, preset: 'clean' })
      }
    }
    await compositor.setup({ kind: 'card', seed: 0, output, items: [] })
    const testCases = cases.map(({ scene, params, cardGallery, preset }) =>
      ({ id: `${scene.id}/${preset}`, module: `/scenes/${scene.directory}/${scene.module}`, params, cardGallery, preset }))
    const results = await compositor.window.webContents.executeJavaScript(`(async (cases) => {
      const { applyTheme } = await import('/scenes/_kit/theme.mjs')
      const results = []
      const fonts = new Map()
      for (const { id, module, params, cardGallery, preset } of cases) {
        const { create } = await import(module)
        const root = document.createElement('section')
        Object.assign(root.style, { position: 'absolute', inset: '0' })
        document.body.append(root)
        const theme = applyTheme(root.style, { preset })
        if (!fonts.has(preset)) {
          fonts.set(preset, Promise.all([
            document.fonts.load(theme.fontBodyWeight + ' 48px "' + theme.fontBody + '"', '한글 Aa'),
            document.fonts.load(theme.fontDisplayWeight + ' 48px "' + theme.fontDisplay + '"', '한글 Aa'),
          ]))
        }
        await fonts.get(preset)
        const scene = create(root, { params, cardGallery })
        await scene.ready
        scene.seek(0)
        const regions = [...root.querySelectorAll('[data-card-text]')].map((node) => {
          const range = document.createRange()
          range.selectNodeContents(node)
          const boxes = [...range.getClientRects()].map(({ left, top, right, bottom }) => ({ left, top, right, bottom }))
          return { value: node.textContent, clipped: node.scrollWidth > node.clientWidth + 1 || node.scrollHeight > node.clientHeight + 1,
            size: [node.clientWidth, node.scrollWidth, node.clientHeight, node.scrollHeight], boxes }
        })
        root.remove()
        results.push({ id, regions })
      }
      return results
      })(${JSON.stringify(testCases)})`)
    for (const { id, regions } of results) {
      assert.ok(regions.length >= 2, id)
      for (const region of regions) {
        assert.equal(region.clipped, false, `${id} ${JSON.stringify(region)}`)
        for (const box of region.boxes) {
          assert.ok(box.left >= 64.8 && box.right <= 1015.2 && box.top >= 81 && box.bottom <= 1269,
            `${id} ${JSON.stringify(box)}`)
        }
      }
    }
    const warnings = await compositor.window.webContents.executeJavaScript(`(async () => {
      const { create } = await import('/scenes/card/text/scene.js')
      const root = document.createElement('section')
      document.body.append(root)
      const scene = create(root, { params: { title: '가'.repeat(360), body: ['예문을 써 봐요.'] } })
      await scene.ready
      scene.seek(0)
      return scene.warnings
    })()`)
    assert.equal(warnings.length, 1)
  } finally { compositor.close() }
}).then(() => app.exit(0), (error) => { console.error(error); app.exit(1) })
