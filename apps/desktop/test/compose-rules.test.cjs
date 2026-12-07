const { test } = require('node:test')
const assert = require('node:assert/strict')
const { extractJsonObject, composePrompt, checkDeckRules, checkReelRules } = require('../src/main/engine/compose/rules.ts')

test('설명과 코드 블록에서 이스케이프된 JSON 객체를 읽는다', () => {
  const object = { text: '따옴표 "와 {강조}', slides: [{ id: 's1' }] }
  assert.deepEqual(extractJsonObject('예시 {아님}\n' + JSON.stringify(object)), object)
  assert.throws(() => extractJsonObject('{"미완성":'), /JSON/u)
})

test('요청에는 허용된 대본과 메모만 넣는다', () => {
  const input = { target: 'reel', brief: { topic: '표현', audio: '/private.aac' }, lines: [
    { text: '가'.repeat(20001), start: 0, end: 2, language: 'ko', path: '/private.mov' },
  ], duration: 15, hasTrack: false, face: [12, 14] }
  const request = composePrompt({ scenes: [] }, input, ['항목 시간을 확인해 주세요.'])
  assert.equal(request.truncated, true)
  assert.equal(request.user.match(/가/gu).length, 20000)
  assert.doesNotMatch(request.user, /private/u)
  assert.match(request.system, /뒤 층은 지원하지/u)
  assert.match(request.user, /이전 출력 오류/u)
})

test('녹화 응답의 구성 오류를 찾아낸다', () => {
  const reel = extractJsonObject('결과 {"items":[{"sceneId":"title.hook","start":-1,"end":9,"params":{},"layer":"behind"},{"sceneId":"title.hook","start":2,"end":3,"params":{},"layer":"behind"}]}')
  const scenes = [{ id: 'title.hook', kind: 'overlay', uses: ['hook'], textSlots: ['text'] }]
  const lines = [{ text: 'Practice together.', language: 'en', start: 2, end: 3 }]
  assert.deepEqual(checkReelRules(reel, { scenes }, { duration: 15, hasTrack: false, brief: {}, lines }).map(({ code }) => code),
    ['caption', 'hook', 'density', 'cta', 'full', 'behind', 'overlap', 'time', 'expression'])
  const deck = extractJsonObject('{"slides":[{"id":"s1","cardId":"card.unknown","params":{"text":"연습"}}]}')
  assert.deepEqual(checkDeckRules(deck, { scenes }).map(({ code }) => code), ['deck_count', 'deck_order', 'deck_emphasis', 'deck_card'])
})

test('릴스 요청에는 영상별 목표와 규칙을 통과한 20초 예시를 담는다', () => {
  const { reelExample } = require('../src/main/engine/compose/rules.ts')
  const { parsePlan } = require('../src/main/engine/render/validate-plan.ts')
  const catalog = require('../../../packages/scenes/dist/catalog.json')
  const example = {
    duration: 20, hasTrack: true, target: 'reel', brief: { keyword: '표현' },
    lines: [{ start: 3, end: 5, language: 'en', text: 'Count on me.' }],
  }
  assert.deepEqual(checkReelRules(parsePlan(reelExample), catalog, example), [])
  const request = composePrompt(catalog, { ...example, duration: 23.4500625 })
  assert.match(request.user, /목표는 자막·색 보정을 뺀 8개이며 허용 범위는 8~9개/u)
  assert.match(request.user, /23.4500625초/u)
  assert.match(request.user, /훅 start <= 0.5초/u)
  assert.match(request.user, /공백은 2.0초 이상/u)
  assert.match(request.system, /규칙을 통과한 20초 예시/u)
  for (const [start, expected] of [[0.5, false], [0.51, true]]) {
    const plan = structuredClone(reelExample)
    plan.items.find(({ id }) => id === 'hook').start = start
    assert.equal(checkReelRules(plan, catalog, example).some(({ code }) => code === 'hook'), expected)
  }
})

test('녹화 응답은 효과 번호를 풀고 모르는 모양이나 훅 밖의 빠른 카메라를 정리한다', () => {
  const { normalizeComposition } = require('../src/main/engine/compose/normalize.ts')
  const catalog = { scenes: [
    { id: 'fx.word-pop', legacyId: 'R64' },
    { id: 'title.hook' },
    { id: 'camera.punch-in', kind: 'camera', uses: ['hook'],
      presets: [{ id: 'fast', legacyId: 'R05', options: { speed: 'fast' } }] },
  ] }
  const raw = extractJsonObject('{"sfx":true,"items":[{"sceneId":"R64","params":{"position":"top","x":4,"y":3,"sfx":false}},{"sceneId":"title.hook","presetId":"missing"},{"sceneId":"r05","start":3,"end":4},{"sceneId":"R199"}]}')
  const { value, findings } = normalizeComposition(raw, catalog, { sfx: false })
  assert.deepEqual(value, { sfx: false, items: [{ sceneId: 'fx.word-pop', params: {} }, { sceneId: 'title.hook' }] })
  assert.deepEqual(findings.map(({ code }) => code), ['unknown_preset', 'hook_fast', 'off_list'])
  assert.equal(raw.items[0].sceneId, 'R64')
})

test('빌드 검사는 없는 후보 번호와 장면 한도를 넘는 글자 칸을 거부한다', async () => {
  const { checkComposeCandidates } = await import('../../../packages/scenes/_compose/check.mjs')
  const scenes = [{ id: 'title.sample', legacyId: 'R01', textSlots: ['text'],
    options: { properties: { text: { type: 'string', maxLength: 10 } } } }]
  const candidate = { ref: 'R01', tier: 'auto', beats: ['hook'], line: '첫 제목', maxLen: { text: 10 }, limit: 1 }
  assert.deepEqual(checkComposeCandidates([candidate], scenes), [candidate])
  assert.throws(() => checkComposeCandidates([{ ...candidate, ref: 'R02' }], scenes), /R02/u)
  assert.throws(() => checkComposeCandidates([{ ...candidate, maxLen: { text: 11 } }], scenes), /R01/u)
})
