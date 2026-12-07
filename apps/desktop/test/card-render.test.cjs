const assert = require('node:assert/strict')
const { execFile } = require('node:child_process')
const { createHash } = require('node:crypto')
const { mkdtemp, readFile, rm } = require('node:fs/promises')
const { tmpdir } = require('node:os')
const { join, resolve } = require('node:path')
const { test } = require('node:test')
const { promisify } = require('node:util')
const { validateDeck } = require('../src/main/engine/render/decks.ts')
const { renderCardPages } = require('../src/main/engine/render/frame-worker.ts')

const root = resolve(__dirname, '../../..')
const catalogPath = join(root, 'packages/scenes/dist/catalog.json')

test('열일곱 종의 카드가 같은 입력에서 같은 1080×1350 PNG를 만든다', { timeout: 80_000 }, async (t) => {
  const jobDir = await mkdtemp(join(tmpdir(), 'shortcut-card-render-'))
  t.after(() => rm(jobDir, { recursive: true, force: true }))
  const catalog = JSON.parse(await readFile(catalogPath, 'utf8'))
  const cards = catalog.scenes.filter(({ kind }) => kind === 'card')
  assert.equal(cards.length, 17)
  const decks = [cards.slice(0, 9), cards.slice(9)].map((group) => validateDeck({
    schemaVersion: 1, kind: 'cardnews', title: '카드 렌더 검증',
    slides: group.map(({ id }, index) => ({ id: String(index), cardId: id, params: {} })),
  }, catalog).deck)
  decks.push(catalog.templates.find(({ legacyId }) => legacyId === 'T001').deck)
  const photoCovers = ['T014', 'T027', 'T041', 'T058', 'T092'].map((number) =>
    catalog.templates.find(({ legacyId }) => legacyId === number).deck)
  const executable = require('electron')
  const outputs = []
  for (let pass = 0; pass < 2; pass++) {
    const pages = decks.flatMap((deck, group) => deck.slides.map((_, index) =>
      ({ deck, index, file: join(jobDir, `${group}-${index}-${pass}.png`) })))
    for (const deck of photoCovers) pages.push({ deck, index: 0, file: join(jobDir, `${deck.legacyId}-${pass}.png`) })
    await renderCardPages({ executable, appPath: resolve(__dirname, '..') },
      { jobDir, signal: t.signal, trackChild: () => () => {}, warn: (warnings) => assert.deepEqual(warnings, []) }, pages)
    const paths = pages.map(({ file }) => file)
    outputs.push(await Promise.all(paths.map(async (file) => {
      const png = await readFile(file)
      assert.equal(png.subarray(1, 4).toString(), 'PNG')
      assert.deepEqual([png.readUInt32BE(16), png.readUInt32BE(20)], [1080, 1350])
      assert.ok(png.length > 8_000)
      return createHash('sha256').update(png).digest('hex')
    })))
  }
  assert.deepEqual(outputs[0], outputs[1])
  assert.equal(new Set(outputs[0]).size, outputs[0].length)
})

test('카드별 긴 한글과 영어 글자가 모두 6% 안쪽에 들어간다', { timeout: 45_000 }, async (t) => {
  const profile = await mkdtemp(join(tmpdir(), 'shortcut-card-geometry-'))
  t.after(() => rm(profile, { recursive: true, force: true }))
  await promisify(execFile)(require('electron'), [join(__dirname, '../fixtures/card-geometry.cjs'), profile], { timeout: 40_000 })
})
