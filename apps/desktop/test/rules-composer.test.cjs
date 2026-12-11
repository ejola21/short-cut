const { test } = require('node:test')
const assert = require('node:assert/strict')
const fixtures = require('../../../tools/compose/fixtures.json')
const catalog = require('../../../packages/scenes/dist/catalog.json')
const template = require('../../../packages/scenes/card/templates/tpl.today-expression.json')
const { composeReelByRules, composeDeckByRules } = require('../src/main/engine/compose/rules-composer.ts')
const { checkReelRules, checkDeckRules } = require('../src/main/engine/compose/rules.ts')
const { validatePlan } = require('../src/main/engine/render/validate-plan.ts')
const { validateDeck } = require('../src/main/engine/render/decks.ts')

test('고정 대본 32개에서 릴스 계획과 덱이 유효하고 결정적이다', () => {
  assert.equal(fixtures.length, 32)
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

const stayLines = [
  [0.18, 5.08, '사장님, 새벽 2시에 외국인 손님이 도착하면 어떻게 하세요?'],
  [5.46, 10.84, '스테이헬로는 큐얼만 찍으면 앱 설치 없이 자기 언어로 책임할 수 있어요.'],
  [11.22, 15.62, '객실번호랑 도어락 비밀번호도 휴대폰에서 바로 확인하고요.'],
  [15.97, 19.8, '외국어로 운이가 와도 지구는 한국어로 답하면 돼요.'],
  [20.24, 21.36, 'Stay Hello!', 'en'],
  [21.68, 23.88, '손님 화면을 직접 체험해보세요.'],
].map(([start, end, text, language]) => ({ start, end, text, ...(language && { language }) }))

function stayEmphasis(topic) {
  const plan = composeReelByRules({
    lines: stayLines, duration: 24.38, brief: { ...(topic && { topic }), keyword: '스테이헬로', look: 'clean' },
  }, catalog)
  return plan.items.filter(({ start, sceneId }) => start > .5 && /^(?:title|fx|prop)\./u.test(sceneId) &&
    sceneId !== 'prop.emoji-stickers').flatMap((item) => {
    const scene = catalog.scenes.find(({ id }) => id === item.sceneId)
    return scene.textSlots.filter((slot) => !slot.includes('[]') && typeof item.params[slot] === 'string' &&
      !/\d/u.test(item.params[slot])).map((slot) => ({ sceneId: item.sceneId, start: item.start, slot, text: item.params[slot] }))
  })
}

test('주제가 있으면 중간 강조 장면은 대본 단어 대신 주제를 표시한다', () => {
  const emphasis = stayEmphasis('모래달 스테이')
  assert.ok(emphasis.length > 0)
  for (const item of emphasis) assert.equal(item.text, '모래달 스테이', JSON.stringify(item))
})

test('주제가 없으면 중간 강조 문구는 기존 대본 추출 결과를 유지한다', () => {
  assert.deepEqual(stayEmphasis(), [
    { sceneId: 'fx.highlight', start: 9.285, slot: 'text', text: '핵심 포인트' },
    { sceneId: 'fx.highlight', start: 12.77, slot: 'text', text: '휴대폰' },
    { sceneId: 'title.pill', start: 16.255, slot: 'text', text: '핵심 포인트' },
  ])
})

test('긴 주제는 대본 단어 대신 단어 경계에서 자른 주제로 강조한다', () => {
  const emphasis = stayEmphasis('제주 모래달 스테이 독채 펜션')
  assert.ok(emphasis.length > 0)
  for (const item of emphasis) assert.equal(item.text, '제주 모래달 스테이', JSON.stringify(item))
})
