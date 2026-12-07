const { test } = require('node:test')
const assert = require('node:assert/strict')
const root = '../src/main/engine/compose/'

test('대본 박자는 실제 숫자, 연속 목록과 영어 뜻풀이를 구별한다', () => {
  const { scriptBeats, scriptNumbers } = require(root + 'beats.ts')
  const lines = [
    ['ko', '오늘 사례를 들려 드려요.'], ['en', 'Count on me.'], ['ko', '저를 믿으라는 뜻이에요.'],
    ['ko', '첫째, 조회 수가 1,200회예요.'], ['ko', '둘째, 팔로워가 20% 늘었어요.'],
    ['ko', '마지막은 이전보다 쉬워요.'],
  ].map(([language, text], i) => ({ start: i * 4, end: i * 4 + 3, language, text }))
  assert.deepEqual(scriptBeats(lines, 24).map(({ beats }) => beats), [
    ['hook'], ['expression'], ['example'], ['number', 'list'], ['number', 'list'], ['compare', 'cta'],
  ])
  assert.deepEqual(scriptNumbers(lines.map(({ text }) => text).join(' ')).map(({ value }) => value), [1200, 20])
  assert.equal(scriptNumbers('첫째, 2단계 순서대로 해 볼게요.').length, 0)
})

test('후보는 같은 대본에서 재현되고 추적과 성과 수치 조건을 지킨다', () => {
  const { shortlist } = require(root + 'candidates.ts')
  const { scriptBeats } = require(root + 'beats.ts')
  const catalog = require('../../../packages/scenes/dist/catalog.json')
  const input = { target: 'reel', brief: {}, duration: 25, hasTrack: false,
    lines: [{ start: 5, end: 10, text: '조회수가 20% 늘었어요.', language: 'ko' }] }
  const pick = (input) => shortlist(catalog, scriptBeats(input.lines, input.duration), input)
  const result = pick(input)
  assert.deepEqual(result, pick(input))
  assert.ok(result.candidates.some(({ ref }) => ref === 'R66'))
  assert.ok(result.candidates.every(({ scene, preset }) => !(preset?.needs ?? scene.needs).includes('track')))
  assert.ok(result.candidates.filter(({ scene }) => scene.category === 'motion').length <= 4)
  assert.ok(!pick({ ...input, lines: [{ ...input.lines[0], text: '조회수가 늘었어요.' }] })
    .candidates.some(({ when }) => when?.numbers))
})

test('없는 성과 숫자를 표시하는 후보는 정리하며 없는 숫자는 요청서에도 노출하지 않는다', () => {
  const { normalizeComposition } = require(root + 'normalize.ts')
  const { composePrompt } = require(root + 'rules.ts')
  const catalog = require('../../../packages/scenes/dist/catalog.json')
  const input = { target: 'reel', brief: {}, duration: 20, hasTrack: false,
    lines: [{ start: 5, end: 10, text: '조회수가 200회예요.', language: 'ko' }] }
  const normalize = (params) => normalizeComposition({ items: [{ sceneId: 'R66', start: 5, end: 7, params }] }, catalog, input)
  assert.equal(normalize({ to: '1,200' }).findings[0].code, 'invented_number')
  assert.equal(normalize({ to: '200' }).value.items[0].params.to, '200')
  assert.equal(normalize({}).value.items[0].params.to, '200')
  for (const fixture of require('../../../tools/compose/fixtures.json')) {
    const { system, candidateChars } = composePrompt(catalog, fixture)
    assert.ok(system.length <= 24000)
    assert.ok(candidateChars <= 10000)
  }
  assert.doesNotMatch(composePrompt(catalog, { ...input, lines: [] }).system, /\bR66 \|/u)
})

test('규칙 구성은 긴 숫자 발화에 새 모션을 배치하며 대본 숫자만 채운다', () => {
  const { composeReelByRules } = require(root + 'rules-composer.ts')
  const { validateComposition } = require(root + 'compose-job.ts')
  const catalog = require('../../../packages/scenes/dist/catalog.json')
  const input = { target: 'reel', brief: { topic: '조회수 기록' }, duration: 20, hasTrack: false,
    lines: [{ start: 0, end: 2.5, text: '기록을 함께 볼까요?', language: 'ko' },
      { start: 5, end: 10, text: '조회수가 200회 늘었어요.', language: 'ko' },
      { start: 12, end: 15, text: '저장 수도 15개였어요.', language: 'ko' }] }
  const raw = composeReelByRules(input, catalog)
  const { value, findings } = validateComposition(raw, catalog, input, false)
  assert.deepEqual(findings, [])
  assert.ok(value.items.some(({ sceneId }) => sceneId.startsWith('motion.')))
  assert.deepEqual(composeReelByRules(input, catalog), raw)
})
