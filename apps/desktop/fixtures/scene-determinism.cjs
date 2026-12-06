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
  const transcript = { segments: [{
    start: 0.15, end: 1.45, language: 'en', text: 'Practice a little every day.',
    words: ['Practice', 'a', 'little', 'every', 'day.'].map((text, index) => ({
      start: 0.15 + index * 0.24, end: 0.38 + index * 0.24, text, p: 1,
    })),
  }, {
    start: 1.48, end: 1.94, language: 'ko', text: '조금씩 해요!',
    words: [{ start: 1.48, end: 1.67, text: '조금씩', p: 1 }, { start: 1.67, end: 1.94, text: '해요!', p: 1 }],
  }] }
  const track = { fps: 30, frames: Array.from({ length: 60 }, () => ({
    face: { cx: 0.5, cy: 0.83, w: 0.15, h: 0.2, score: 1 },
  })) }
  const compositor = await openCompositor(resolve(__dirname, '../../..'), output, new AbortController().signal)
  try {
    const overlays = compositor.catalog.scenes.filter(({ kind }) => kind === 'overlay')
    assert.ok(overlays.length)
    async function capture(scene, time, checkBounds = false, bitmapOnly = false) {
      await compositor.seek(time, scene.layerHint)
      await compositor.window.webContents.executeJavaScript('new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)))')
      const image = await compositor.window.webContents.capturePage(undefined, { stayHidden: true, stayAwake: true })
      assert.deepEqual(image.getSize(), output)
      const bitmap = image.toBitmap()
      if (checkBounds) {
        let minY = output.height, maxY = 0, maxX = 0
        for (let index = 3; index < bitmap.length; index += 4) {
          if (bitmap[index] < 100) continue
          const pixel = (index - 3) / 4
          const y = Math.floor(pixel / output.width)
          minY = Math.min(minY, y)
          maxY = Math.max(maxY, y)
          maxX = Math.max(maxX, pixel % output.width)
        }
        assert.ok(maxY > minY, `${scene.id} 표본이 비었습니다.`)
        if (scene.layerHint === 'front' && !/^(?:full|fx\.title-basic|caption\.basic)/u.test(scene.id)) {
          assert.ok(minY >= output.height * 0.08 - 1 && maxY < output.height * 0.8 && maxX < output.width * 0.88,
            `${scene.id} 안전 영역: ${minY}, ${maxY}, ${maxX}`)
        }
        if (/^caption\.(box|pop|dual)$/u.test(scene.id)) assert.ok(maxY < output.height * 0.73, `${scene.id} 얼굴 가림`)
      }
      if (bitmapOnly) return bitmap
      return createHash('sha256').update(bitmap).digest('hex')
    }
    const longText = '매일 한국어와 영어를 조금씩 소리 내어 읽는 연습을 해요. Practice speaking clearly with a friend every day.'
    for (const scene of overlays) {
      const item = scene.sample?.items[0] ?? { id: 'sample', sceneId: scene.id, start: 0, end: 2, params: {} }
      const plan = { seed: 42, output, items: [item] }
      const time = scene.sampleAt ?? 0.7
      const alternate = scene.id === 'fx.title-basic' ? 0.2 : Math.min(item.end - 0.02, time + 0.4)
      assert.deepEqual((await compositor.setup(plan, transcript, track)).warnings, [])
      const hashes = []
      for (const t of [time, alternate, time, alternate]) hashes.push(await capture(scene, t, hashes.length === 0))
      assert.equal(hashes[0], hashes[2], scene.id)
      assert.equal(hashes[1], hashes[3], scene.id)
      if (['caption.basic', 'caption.pop', 'fx.title-basic'].includes(scene.id)) assert.notEqual(hashes[0], hashes[1], scene.id)
      if (scene.id.startsWith('title.')) {
        const longPlan = { ...plan, items: [{ ...item, params: { text: longText } }] }
        assert.deepEqual((await compositor.setup(longPlan, transcript, track)).warnings, [])
        assert.notEqual(await capture(scene, time, true), hashes[0], scene.id)
      }
      if (/^(expr\.|cta\.|fx\.(counter|highlight))/u.test(scene.id)) {
        const params = Object.fromEntries(scene.textSlots.map((key) =>
          key.endsWith('[]') ? [key.slice(0, -2), [longText, longText]] : [key, longText]))
        const longPlan = { ...plan, items: [{ ...item, params }] }
        assert.deepEqual((await compositor.setup(longPlan, transcript, track)).warnings, [])
        assert.notEqual(await capture(scene, time, true), hashes[0], scene.id)
      }
      if (scene.id.startsWith('full.')) {
        const base = await capture(scene, 0, false, true)
        const active = await capture(scene, time, false, true)
        let changes = 0
        for (let i = 0; i < base.length; i += 4) {
          if (base.subarray(i, i + 4).equals(active.subarray(i, i + 4))) continue
          changes++
          const x = (i / 4) % output.width
          const y = Math.floor(i / 4 / output.width)
          assert.ok(x < Math.ceil(output.width * 0.88) && y >= Math.floor(output.height * 0.08) && y < output.height * 0.8,
            `${scene.id} 전체 화면 글자 가림 영역: ${x}, ${y}`)
        }
        assert.ok(changes > 100, scene.id)
        if (scene.id === 'full.chat') {
          assert.notEqual(await capture(scene, 0.71), await capture(scene, 0.73), '지정한 시각에 답장 표시')
        }
      }
      if (scene.id === 'expr.quiz') {
        assert.deepEqual((await compositor.setup(plan, transcript, track)).warnings, [])
        assert.notEqual(await capture(scene, 1.29), await capture(scene, 1.31), '정해진 시각에 정답 공개')
      }
      if (scene.id === 'caption.dual') {
        const withoutMeaning = { ...plan, items: [{ ...item, params: {} }] }
        assert.deepEqual((await compositor.setup(withoutMeaning, transcript, track)).warnings, [])
        assert.notEqual(await capture(scene, time, true), hashes[0], '한국어 뜻이 빠져도 영어 자막을 표시합니다.')
        const longMeaning = { ...plan, items: [{ ...item, params: { meanings: [{ start: 0, end: 1.4, text: longText }] } }] }
        assert.deepEqual((await compositor.setup(longMeaning, transcript, track)).warnings, [])
        await capture(scene, time, true)
      }
      console.log(`${scene.id}: ${hashes[0]} ${hashes[1]}`)
    }
  } finally {
    compositor.close()
  }
}).then(() => app.exit(0), (error) => {
  console.error(error)
  app.exit(1)
})
