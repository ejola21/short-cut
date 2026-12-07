import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'
import { emphasisRuns } from '../_kit/emphasis.mjs'
import { layouts } from '../_kit/card-gallery.mjs'

test('갤러리 사진 칸을 채우고 연속된 두 번호에는 같은 사진을 쓰지 않는다', async () => {
  const { templates } = JSON.parse(await readFile(new URL('../dist/catalog.json', import.meta.url), 'utf8'))
  const media = JSON.parse(await readFile(new URL('../_media/sources.json', import.meta.url), 'utf8'))
  const available = new Set(media.map(({ path }) => path.replace(/\.jpg$/u, '')))
  const used = new Set()
  let previous = new Set()
  for (const { legacyId, deck } of templates.filter(({ legacyId }) => legacyId)) {
    const layout = layouts[deck.gallery.layout]
    const cover = deck.slides[0].params
    if (layout.panel === 'scrim') assert.ok(cover.image, legacyId)
    else if (layout.panel === 'grid' || cover.grid || cover.gridImages) assert.equal(cover.gridImages?.length, 4, legacyId)
    else if (layout.photo) assert.ok(cover.image, legacyId)
    if (layout.panel === 'phone') {
      for (const { params } of deck.slides.filter(({ cardId }) => cardId === 'card.text')) {
        assert.ok(params.image, legacyId)
      }
    }
    const images = new Set(deck.slides.flatMap(({ params }) => [params.image, ...(params.gridImages ?? [])].filter(Boolean)))
    for (const image of images) {
      assert.ok(available.has(image), `${legacyId} ${image}`)
      assert.ok(!previous.has(image), `${legacyId} ${image}`)
      used.add(image)
    }
    previous = images
  }
  assert.deepEqual(used, available)
})

test('릴리컷 카드 여덟 종과 일련번호가 있는 예시 100개를 목록에 담는다', async () => {
  const catalog = JSON.parse(await readFile(new URL('../dist/catalog.json', import.meta.url), 'utf8'))
  for (const id of ['text', 'steps', 'vs', 'rank', 'before-after', 'quote', 'poll', 'timeline']) {
    assert.ok(catalog.scenes.some((scene) => scene.id === 'card.' + id), id)
  }
  assert.equal(catalog.templates.length, 105)
  const examples = catalog.templates.filter(({ legacyId }) => legacyId)
  assert.deepEqual(examples.map(({ legacyId }) => legacyId),
    Array.from({ length: 100 }, (_, index) => 'T' + String(index + 1).padStart(3, '0')))
  assert.equal(new Set(examples.map(({ group }) => group)).size, 7)
  assert.equal(examples.reduce((count, { deck }) => count + deck.slides.length, 0), 720)
  assert.doesNotMatch(JSON.stringify(examples), /\/Users\/|@cardnews\.lab|reelycut/iu)
})

test('강조 기호는 묶인 글자만 룩 강조로 보내며 글의 순서를 보존한다', () => {
  assert.deepEqual(emphasisRuns('영어로 {a little} 연습'), [
    { text: '영어로 ', accent: false }, { text: 'a little', accent: true }, { text: ' 연습', accent: false },
  ])
  assert.deepEqual(emphasisRuns('여는 {기호'), [{ text: '여는 {기호', accent: false }])
})

test('카드는 전용 크기와 요약 글자 칸을 요구하고 글꼴 밖 기호를 거절한다', async (t) => {
  const root = await mkdtemp(join(tmpdir(), 'shortcut-card-glyph-'))
  t.after(() => rm(root, { recursive: true, force: true }))
  const dir = join(root, 'card', 'cover')
  await mkdir(dir, { recursive: true })
  const source = join(dir, 'scene.json')
  const card = { schemaVersion: 1, id: 'card.cover', name: '표지', kind: 'card', category: 'card', uses: ['any'],
    defaultDuration: null, needs: [], layerHint: 'front', textSlots: ['title'], size: [1080, 1350], summaryKey: 'title',
    options: { type: 'object', properties: { title: { type: 'string', default: '표지' } }, additionalProperties: false }, license: 'own' }
  await writeFile(join(dir, 'scene.js'), 'export function create() { return {} }')
  async function build(manifest) {
    await writeFile(source, JSON.stringify(manifest))
    return spawnSync(process.execPath, [join(import.meta.dirname, '../build.mjs'), root], { encoding: 'utf8' })
  }
  assert.equal((await build(card)).status, 0)
  assert.equal(JSON.parse(await readFile(join(root, 'dist', 'catalog.json'), 'utf8')).scenes[0].kind, 'card')
  assert.match((await build({ ...card, size: [1080, 1920] })).stderr, /올바르지 않습니다/u)
  assert.match((await build({ ...card, summaryKey: 'missing' })).stderr, /요약 칸/u)
  assert.match((await build({ ...card, name: '표지 😊' })).stderr, /동봉 글꼴 범위 밖/u)
})
