const assert = require('node:assert/strict')
const { createHash } = require('node:crypto')
const { basename, resolve } = require('node:path')
const { app } = require('electron')
const { textBoxes, overlap } = require('../../apps/desktop/fixtures/text-boxes.cjs')

const script = process.argv.findIndex((value) => basename(value) === basename(__filename))
const [root, profile, ...ids] = process.argv.slice(script + 1)
const width = 270
const height = 480
const long = '오늘도 사용할 영어 표현을 하나씩 소리 내어 따라 말하고 배운 내용을 다시 들어 보며 문장을 천천히 읽어요'
const hash = (buffer) => createHash('sha256').update(buffer).digest('hex')
const face = { cx: 0.5, cy: 0.44, w: 0.2, h: 0.13, score: 1 }
const track = { schemaVersion: 1, analysisWidth: width, fps: 30,
  frames: Array.from({ length: 120 }, (_, index) => ({ t: index / 30, face })) }
const sampleWords = ['댓글', '한', '줄을', '읽고', '영어', '표현을', 'DM으로', '받아요.']
const sampleTranscript = {
  segments: [{ start: 0.15, end: 2.63, text: sampleWords.join(' '),
    words: sampleWords.map((text, index) => ({ text, start: 0.15 + index * 0.31, end: 0.41 + index * 0.31 })) }],
}

function longSlot(params, slot, value) {
  const key = slot.replace(/\[\]$/u, '')
  if (slot.endsWith('[]')) params[key] = [value, value]
  else params[key] = value
}

function audit(images, id, label) {
  let ink = 0
  for (const image of images) {
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        if (image[(y * width + x) * 4 + 3] <= 150) continue
        ink++
        assert.ok(x >= width * 0.12 - 1 && x < width * 0.88 + 1 && y >= height * 0.08 - 1 && y < height * 0.8 + 1,
          `${id} ${label}: ${x},${y}`)
      }
    }
  }
  return ink
}

app.setPath('userData', profile)
app.whenReady().then(async () => {
  const { openCompositor } = require(resolve(root, 'apps/desktop/out/main/compositor.js'))
  const compositor = await openCompositor(root, { width, height }, AbortSignal.timeout(130_000))
  try {
    await compositor.window.webContents.executeJavaScript(`{
      const attach = Element.prototype.attachShadow
      Element.prototype.attachShadow = function (options) { return attach.call(this, { ...options, mode: 'open' }) }
      void 0
    }`)
    for (const id of ids) {
      const scene = compositor.catalog.scenes.find((entry) => entry.legacyId === id ||
        entry.presets?.some(({ legacyId }) => legacyId === id))
      const preset = scene.presets?.find(({ legacyId }) => legacyId === id)
      const items = scene.sample.items.filter((item) => item.sceneId === scene.id).filter((item) =>
        scene.id !== 'chart.glass-graph' || id === 'R54' || item.params.part !== 'front').map((item) => ({
        ...item, ...(preset && { params: { ...preset.options, ...(item.params.part && { part: item.params.part }) } }),
        ...(item.params.part !== 'front' && preset?.layer && { layer: preset.layer }),
        ...(item.params.part !== 'front' && preset?.behindMask && { behindMask: preset.behindMask }),
      }))
      const plan = { ...scene.sample, items, output: { width, height }, measureInk: true }
      const at = scene.sampleAt
      async function setup(transcript = sampleTranscript) {
        const { warnings, hasBehind, hasHead } = await compositor.setup(plan, transcript, track)
        assert.deepEqual(warnings, [], id)
        return ['front', ...(hasBehind ? ['behind'] : []), ...(hasHead ? ['head'] : [])]
      }
      async function capture(layers, time, slot) {
        const result = []
        const boxes = new Map()
        for (const layer of layers) {
          assert.deepEqual(await compositor.seek(time, layer), [], id)
          await compositor.window.webContents.executeJavaScript('new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)))')
          const image = await compositor.window.webContents.capturePage(undefined, { stayHidden: true, stayAwake: true })
          result.push(image.toBitmap())
          if (slot) {
            const groups = await compositor.window.webContents.executeJavaScript(`((read) =>
              [...document.querySelectorAll('.item')].flatMap((host, index) =>
                host.shadowRoot && !host.hidden && !host.parentElement.hidden ? [{
                  index, words: read(host.shadowRoot, true).map(({ text, bounds }) => ({ text, lines: bounds.length })),
                  bounds: read(host.shadowRoot).flatMap(({ bounds }) => bounds),
                }] : [])
            )(${textBoxes})`)
            for (const { index, words, bounds } of groups) {
              const split = words.find(({ lines }) => lines > 1)
              assert.equal(split, undefined, `${id}/${slot} 단어 중간 줄바꿈 ${split?.text}`)
              boxes.set(index, bounds)
            }
          }
        }
        const collision = overlap([...boxes.values()])
        assert.equal(collision, undefined, `${id}/${slot} 겹치는 글자 상자 ${JSON.stringify(collision)}`)
        return result
      }
      const layers = await setup()
      const first = await capture(layers, at)
      assert.ok(audit(first, id, '견본') > 4, id + ' 견본')
      await capture(layers, items[0].end - 0.04)
      await capture(layers, 0.13)
      assert.deepEqual((await capture(layers, at)).map(hash), first.map(hash), id)

      if (scene.textSlots.length) {
        for (const slot of scene.textSlots) {
          for (const value of [long, long + '\n' + long]) {
            plan.items = items.map((item) => {
              const params = { ...item.params }
              longSlot(params, slot, value)
              return { ...item, params }
            })
            const result = await capture(await setup(), at, slot)
            audit(result, id, slot)
          }
        }
      }
      if (id === 'R110') {
        const transcript = { segments: [{ start: 0, end: 2, words: ['댓글', long, long].map((text, i) =>
          ({ text, start: i * 0.5, end: i * 0.5 + 0.25 })) }] }
        assert.ok(audit(await capture(await setup(transcript), 0.63, '대본'), id, '긴 대본') > 4, id)
      }
    }
  } finally {
    compositor.close()
  }
  app.exit(0)
}).catch((error) => {
  console.error(error)
  app.exit(1)
})
