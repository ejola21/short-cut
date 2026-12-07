const assert = require('node:assert/strict')
const { execFileSync } = require('node:child_process')
const { mkdtempSync, readFileSync, rmSync } = require('node:fs')
const { tmpdir } = require('node:os')
const { join, resolve } = require('node:path')
const { test } = require('node:test')
const { collectSoundCues } = require('../src/main/engine/render/sound-effects.ts')
const { resolveLayouts } = require('../src/main/engine/render/layout.ts')
const { replaceScene } = require('../src/renderer/workflow.ts')
const { matchesSceneNumber } = require('../../../packages/mcp-adapter/src/scene-lookup.mjs')
const { reelycutCues } = require('../../../packages/scenes/_sfx/reelycut-cues.mjs')
const { fitText } = require('../../../packages/scenes/_kit/text-fit.mjs')

const root = resolve(__dirname, '../../..')
const catalog = JSON.parse(readFileSync(resolve(root, 'packages/scenes/dist/catalog.json')))
const cues = require('../../../packages/scenes/_sfx/cues.json')
const ids = '06 08 18 19 21 23 25 27 33 37 39 41 43 46 47 49 50 53 54 63 64 65 66 67 68 69 70 71 72 73 74 75 76 99 100 102 103 104 109 110 111 112 113 119'
  .split(' ').map((n) => 'R' + n)

test('릴리컷 글자·그래프 번호 44개가 장면과 원래 효과음을 정확히 가리킨다', () => {
  const matches = catalog.scenes.flatMap((scene) =>
    [{ scene, item: scene }, ...(scene.presets ?? []).map((item) => ({ scene, item }))])
  for (const id of ids) {
    const entries = matches.filter(({ item }) => matchesSceneNumber(item.legacyId, id.toLowerCase()))
    assert.equal(entries.length, 1, id)
    const [{ item }] = entries
    const expected = cues.presets.find(({ legacyId }) => legacyId === id).effect
    assert.equal(item.sfx.reelycut, expected, id)
  }
})

test('머리 뒤 큰 글자와 릴리컷 자막 프리셋의 기본 가림과 길이를 적용한다', () => {
  const behind = catalog.scenes.find(({ id }) => id === 'title.behind')
  const caption = catalog.scenes.find(({ id }) => id === 'caption.pop')
  const plan = { ...behind.sample, source: { kind: 'analysis', durationSec: 8 }, items: [] }
  const added = replaceScene(plan, behind, undefined, behind.presets[0].options, undefined, behind.presets[0].id)
  assert.equal(added.items[0].behindMask, 'head')
  assert.equal(added.items[0].end, 3)
  const full = replaceScene(plan, caption, undefined, caption.presets[0].options, undefined, caption.presets[0].id)
  assert.equal(full.items[0].end, 8)
})

test('강조 단어 효과음은 자막 항목 안의 실제 단어 시각에 한 번씩 나온다', () => {
  const preset = 'timed'
  const item = { id: 'caption', sceneId: 'caption.pop', presetId: preset, start: 1, end: 3,
    params: { maxChars: 11, emphasis: ['댓글', 'dm', '무료'] } }
  const words = [
    { text: '무료', start: 0.5, end: 1.1 },
    { text: '댓글로', start: 1.3, end: 1.55 },
    { text: '영어', start: 1.61, end: 1.83 },
    { text: 'DM으로!', start: 1.95, end: 2.15 },
    { text: '무료!', start: 2.43, end: 2.73 },
    { text: '무료', start: 3, end: 3.4 },
  ]
  const transcript = { segments: [{ text: words.map(({ text }) => text).join(' '), start: 0.5, end: 3.4, words }] }
  assert.deepEqual(collectSoundCues({ items: [item] }, catalog, 4, transcript), [1.3, 1.95, 2.43].map((time) =>
    ({ time, sound: 'reelycut-pop', gain: 0.9 * cues.gain })))
  assert.deepEqual(collectSoundCues({ items: [item] }, catalog, 4), [])

  const title = catalog.scenes.find(({ id }) => id === 'title.behind')
  const { options } = title.presets.find(({ id }) => id === 'drop')
  const original = reelycutCues('backdrop-word', options, 3)
  const timed = collectSoundCues({ items: [{ ...title.sample.items[0], end: 3, presetId: 'drop', params: options }] }, catalog, 3)
  assert.deepEqual(timed, original.map(({ at: time, sound, gain }) => ({ time, sound, gain })))
})

test('잡지 표지 문구를 줄여 얼굴 아래에 두고 위쪽 제목 자리를 비운다', () => {
  const cover = catalog.scenes.find(({ id }) => id === 'title.magazine')
  const face = { x: 0.28, y: 0.23, width: 0.52, height: 0.515 }
  const faces = Array.from({ length: 90 }, () => face)
  const { layouts, warnings } = resolveLayouts(cover.sample, catalog, undefined, faces, 30)
  const { box } = layouts[1][0]
  assert.ok(box.y > face.y + face.height)
  assert.ok(box.y + box.height <= 0.8)
  assert.ok(box.scale < 1 && box.scale >= cover.layout.minScale)
  assert.deepEqual(warnings, [])
  const graph = catalog.scenes.find(({ id }) => id === 'chart.glass-graph')
  const bento = graph.presets.find(({ id }) => id === 'bento')
  const [back, tiles] = graph.sample.items
  const placed = replaceScene({ ...graph.sample, items: [] }, graph, undefined, bento.options, undefined, bento.id)
  assert.equal(placed.items[0].layer, 'behind')
  assert.equal(placed.items[0].behindMask, 'head')
  const dashboard = { ...graph.sample, items: [{ ...back, layer: 'behind' }, tiles] }
  const graphBox = resolveLayouts(dashboard, catalog, undefined, faces, 30).layouts[1][0].box
  assert.ok(graphBox.y > face.y + face.height)
  assert.ok(graphBox.y + graphBox.height <= 0.8)
})

test('긴 한글 한 줄과 두 줄은 화면에 맞춰 줄이면서 어절을 보존한다', () => {
  const measure = (text, size) => [...text].length * size
  const sentence = '오늘의 긴 영어표현연습문장을 여러 번 소리 내어 읽어요'
  for (const text of [sentence, sentence + '\n' + sentence]) {
    const fitted = fitText(text, { width: 96, height: 60 }, measure, { min: 0.1, max: 64 })
    assert.ok(fitted.fits && fitted.size < 64)
    assert.deepEqual(fitted.lines.join(' ').split(/\s+/u), text.split(/\s+/u))
  }
})

test('글자·그래프 44개가 되감기에 같은 픽셀을 그리고 긴 한글을 가림 영역 안에 둔다', { timeout: 150_000 }, (t) => {
  const profile = mkdtempSync(join(tmpdir(), 'shortcut-reelycut-text-'))
  t.after(() => rmSync(profile, { force: true, recursive: true }))
  execFileSync(require('electron'), ['--disable-gpu', '--force-device-scale-factor=1',
    resolve(root, 'tools/scenes/verify-reelycut-text.cjs'), root, profile, ...ids], { timeout: 140_000, stdio: 'pipe' })
})
