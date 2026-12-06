const assert = require('node:assert/strict')
const { mkdtemp, rm } = require('node:fs/promises')
const { tmpdir } = require('node:os')
const { join } = require('node:path')
const { test } = require('node:test')
const { enginePaths } = require('../src/main/engine/paths.ts')
const { parseDeck, saveDeck, readDeck, validateDeck } = require('../src/main/engine/render/decks.ts')

const card = (id) => ({ id, kind: 'card', options: { type: 'object', additionalProperties: false, properties: {
  text: { type: 'string', default: '예시' },
} } })
const catalog = { scenes: [card('card.cover'), card('card.cta'), { ...card('card.other'), kind: 'overlay' }] }
const slide = (id, cardId = 'card.cover', params = { text: '영어 예문' }) => ({ id, cardId, params })
const sample = { schemaVersion: 1, kind: 'cardnews', title: '영어 한 문장', slides: [slide('s1'), slide('s2', 'card.cta')] }

test('덱은 1~10장과 고유한 장 식별자만 받는다', () => {
  for (const slides of [[], Array.from({ length: 11 }, (_, i) => slide(String(i))), [slide('s1'), slide('s1')]]) {
    assert.throws(() => parseDeck({ ...sample, slides }), { status: 400 })
  }
  assert.equal(parseDeck({ ...sample, slides: Array.from({ length: 10 }, (_, i) => slide(String(i))) }).slides.length, 10)
  assert.throws(() => parseDeck({ ...sample, kind: 'reel' }), { status: 400 })
})

test('카드 옵션을 검증하고 표지와 마지막 카드 권장은 경고로 남긴다', () => {
  const valid = validateDeck(sample, catalog)
  assert.deepEqual(valid.warnings, [])
  const input = { ...sample, slides: [slide('s1', 'card.cta', { text: 3, stray: true }), slide('s2', 'card.other')] }
  const { deck, warnings } = validateDeck(input, catalog)
  assert.deepEqual(deck.slides, [slide('s1', 'card.cta', { text: '예시' })])
  assert.match(warnings.join('\n'), /모르는 옵션.*\n.*기본값.*\n.*목록.*\n.*첫 장/su)
  assert.ok(validateDeck({ ...sample, slides: [slide('s1')] }, catalog).warnings.some((warning) => warning.includes('마지막 장')))
  assert.throws(() => validateDeck({ ...sample, slides: [slide('s1', 'card.missing')] }, catalog), { status: 400 })
  assert.equal(input.slides[0].params.text, 3)
})

test('덱을 새 식별자로 추가하고 latest를 바꿔도 이전 내용은 유지한다', async (t) => {
  const root = await mkdtemp(join(tmpdir(), 'shortcut-deck-'))
  t.after(() => rm(root, { recursive: true, force: true }))
  const paths = enginePaths(root)
  const project = '01ARZ3NDEKTSV4RRFFQ69G5FAV'
  await assert.rejects(readDeck(paths, project), { status: 404 })
  const first = await saveDeck(paths, project, sample)
  const next = { ...sample, title: '다음 덱' }
  const second = await saveDeck(paths, project, next)
  assert.notEqual(first, second)
  assert.deepEqual(await readDeck(paths, project, first), { id: first, deck: sample })
  assert.deepEqual(await readDeck(paths, project), { id: second, deck: next })
  await assert.rejects(readDeck(paths, project, '../other'), { status: 400 })
})
