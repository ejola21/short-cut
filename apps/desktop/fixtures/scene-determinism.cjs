const { app } = require('electron')
const assert = require('node:assert/strict')
const { createHash } = require('node:crypto')
const { resolve } = require('node:path')
const { openCompositor } = require('../out/main/compositor.js')

app.disableHardwareAcceleration()
app.commandLine.appendSwitch('force-device-scale-factor', '1')
app.setPath('userData', process.argv[2])
app.on('window-all-closed', () => {})

app.whenReady().then(async () => {
  const output = { width: 360, height: 640 }
  const transcript = { segments: [{ words: [
    { start: 0.1, end: 0.8, text: '하나!', p: 1 },
    { start: 0.8, end: 1.4, text: '둘', p: 1 },
  ] }] }
  const track = { fps: 30, frames: Array.from({ length: 60 }, () => ({
    face: { cx: 0.5, cy: 0.83, w: 0.15, h: 0.2, score: 1 },
  })) }
  const compositor = await openCompositor(resolve(__dirname, '../../..'), output, new AbortController().signal)
  try {
    const overlays = compositor.catalog.scenes.filter(({ kind }) => kind === 'overlay')
    assert.ok(overlays.length)
    for (const scene of overlays) {
      const plan = { seed: 42, output, items: [{
        id: 'sample', sceneId: scene.id, start: 0, end: 2, params: {},
      }] }
      assert.deepEqual((await compositor.setup(plan, transcript, track)).warnings, [])
      const hashes = []
      for (const t of [0.2, 1, 0.2, 1]) {
        await compositor.seek(t, scene.layerHint)
        await compositor.window.webContents.executeJavaScript('new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)))')
        const image = await compositor.window.webContents.capturePage(undefined, { stayHidden: true, stayAwake: true })
        assert.deepEqual(image.getSize(), output)
        const bitmap = image.toBitmap()
        hashes.push(createHash('sha256').update(bitmap).digest('hex'))
      }
      assert.equal(hashes[0], hashes[2], scene.id)
      assert.equal(hashes[1], hashes[3], scene.id)
      assert.notEqual(hashes[0], hashes[1], scene.id)
      console.log(`${scene.id}: ${hashes[0]} ${hashes[1]}`)
    }
  } finally {
    compositor.close()
  }
}).then(() => app.exit(0), (error) => {
  console.error(error)
  app.exit(1)
})
