const { test } = require('node:test')
const assert = require('node:assert/strict')
const fixtures = require('../../../tools/compose/fixtures.json')
const catalog = require('../../../packages/scenes/dist/catalog.json')
const template = require('../../../packages/scenes/card/templates/tpl.today-expression.json')
const { composeReelByRules, composeDeckByRules } = require('../src/main/engine/compose/rules-composer.ts')
const { checkReelRules, checkDeckRules } = require('../src/main/engine/compose/rules.ts')
const { validatePlan } = require('../src/main/engine/render/validate-plan.ts')
const { validateDeck } = require('../src/main/engine/render/decks.ts')

test('고정 대본 20개에서 릴스 계획과 덱이 유효하고 결정적이다', () => {
  assert.equal(fixtures.length, 20)
  for (const input of fixtures) {
    const raw = composeReelByRules(input, catalog)
    const { plan } = validatePlan(raw, catalog, { durationSec: input.duration, transcript: true, track: true })
    assert.deepEqual(composeReelByRules(input, catalog), raw)
    assert.equal(plan.items.length, raw.items.length, input.id)
    const codes = checkReelRules(plan, catalog, input).map(({ code }) => code)
    assert.deepEqual(codes, [], input.id)
    const deck = validateDeck(composeDeckByRules(input, template), catalog).deck
    assert.equal(deck.slides.length, 5, input.id)
    assert.deepEqual(checkDeckRules(deck, catalog), [], input.id)
  }
})

test('댓글 키워드 없이도 팔로우 권유가 들어가고 다시 말한 영어 표현은 퀴즈에 쓴다', () => {
  const input = { ...fixtures.find(({ id }) => id === 'mixed-05'), brief: {} }
  input.lines = [...input.lines, { ...input.lines[1], start: 14, end: 17 }]
  const plan = composeReelByRules(input, catalog)
  assert.ok(plan.items.some(({ sceneId }) => sceneId === 'cta.follow'))
  assert.ok(plan.items.some(({ sceneId }) => sceneId === 'expr.quiz'))
  assert.deepEqual(checkReelRules(plan, catalog, input), [])
})
