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
  assert.deepEqual(scriptNumbers('조회수가 1만회였고 저장률은 삼십 퍼센트예요.').map(({ value }) => value), [10000, 30])
  assert.deepEqual(scriptNumbers('두 명에서 ４명으로 늘고 전환율은 −1%였어요.').map(({ value }) => value), [2, 4, -1])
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

test('신규 고정 대본의 줄별 박자가 명세와 같다', () => {
  const { scriptBeats } = require(root + 'beats.ts')
  const fixtures = require('../../../tools/compose/fixtures.json').filter(({ expect }) => expect?.beats)
  assert.equal(fixtures.length, 12)
  for (const { id, lines, duration, expect } of fixtures) {
    assert.deepEqual(scriptBeats(lines, duration).map(({ beats }) => beats), expect.beats, id)
  }
})

test('정리 과정에서 채워진 기본 성과 숫자도 다시 확인한다', () => {
  const { validateComposition } = require(root + 'compose-job.ts')
  const { composeReelByRules } = require(root + 'rules-composer.ts')
  const catalog = require('../../../packages/scenes/dist/catalog.json')
  const input = require('../../../tools/compose/fixtures.json').find(({ id }) => id === 'feat-num-01')
  const raw = composeReelByRules(input, catalog)
  raw.items.push({ id: 'invalid-counter', sceneId: 'R66', start: 15, end: 16, params: { to: '곧 공개' } })
  const result = validateComposition(raw, catalog, input, true)
  assert.ok(result.findings.some(({ code }) => code === 'invented_number'))
  assert.ok(!result.value.items.some(({ id }) => id === 'invalid-counter'))
})

test('세트가 생기면 대본 시간에 맞추고 가림 자료 없이 뒤쪽 효과 세트를 고르지 않는다', () => {
  const { shortlist } = require(root + 'candidates.ts')
  const { scriptBeats } = require(root + 'beats.ts')
  const catalog = require('../../../packages/scenes/dist/catalog.json')
  const sets = [{ id: 'S1', name: '댓글 유도', baseDurationSec: 10,
    items: [{ legacyId: 'R03', start: 0, end: 2, params: {} }, { legacyId: 'R13', start: 8, end: 10, params: {} }] }]
  const input = { target: 'reel', brief: { keyword: '안내' }, lines: [], duration: 12, hasTrack: true }
  const pick = (catalog, args) => shortlist(catalog, scriptBeats(args.lines, args.duration), args).suggestedSets
  assert.deepEqual(pick({ ...catalog, sets: undefined }, input), [])
  assert.deepEqual(pick({ ...catalog, sets }, { ...input, hasTrack: false }), [])
  const [short] = pick({ ...catalog, sets }, input)
  assert.equal(short.items.at(-1).start, 9.6)
  const [long] = pick({ ...catalog, sets }, { ...input, duration: 20 })
  assert.equal(long.items.at(-1).start, 16)
  assert.equal(long.items.at(-1).params.text, '안내')
})

test('고리 그래프의 비운 숫자 범례가 원래 견본 수치로 돌아가지 않는다', () => {
  const { normalizeComposition } = require(root + 'normalize.ts')
  const catalog = require('../../../packages/scenes/dist/catalog.json')
  const input = require('../../../tools/compose/fixtures.json').find(({ id }) => id === 'feat-num-01')
  const normalize = (p) => normalizeComposition({ items: [{ sceneId: 'M29', start: 5, end: 10, params: { p, l2: '', l3: '' } }] }, catalog, input)
  const { value } = normalize('35%')
  const { p, l2, l3 } = value.items[0].params
  assert.equal(p, '35%')
  assert.ok(l2.trim() && l3.trim())
  assert.doesNotMatch(l2 + l3, /[0-9]/u)
  assert.equal(normalize('24').findings[0].code, 'invented_number')
})


test('동봉한 세트가 있으면 자료 배포 추천과 숫자 보호가 요청서에 적용된다', () => {
  const { composePrompt } = require(root + 'rules.ts')
  const { shortlist } = require(root + 'candidates.ts')
  const { scriptBeats } = require(root + 'beats.ts')
  const catalog = require('../../../packages/scenes/dist/catalog.json')
  if (!catalog.sets?.length) return
  assert.equal(catalog.sets.filter(({ id }) => /^S\d+$/u.test(id)).length, 23)
  assert.equal(catalog.sets.filter(({ id }) => id.startsWith('overseas-')).length, 4)
  const inputs = require('../../../tools/compose/fixtures.json')
  const giveaway = inputs.find(({ id }) => id === 'feat-kw-01')
  const numeric = inputs.find(({ id }) => id === 'feat-num-01')
  const noNumeric = inputs.find(({ id }) => id === 'feat-notrack-01')
  const picks = (input) => shortlist(catalog, scriptBeats(input.lines, input.duration), input).suggestedSets
  assert.equal(picks(giveaway)[0].id, 'S3')
  assert.match(composePrompt(catalog, giveaway).user, /추천 조합 A.*장보기/u)
  assert.ok(picks(numeric).some(({ id }) => ['S5', 'S9', 'S12', 'S24'].includes(id)))
  assert.ok(picks(noNumeric).every(({ id }) => !['S5', 'S9', 'S12', 'S24'].includes(id)))
})

test('공급자 구성이 제목과 전체 화면의 위치를 어기면 보정하며 내역을 남긴다', () => {
  const { validateComposition } = require(root + 'compose-job.ts')
  const { reelExample } = require(root + 'rules.ts')
  const catalog = require('../../../packages/scenes/dist/catalog.json')
  const input = { target: 'reel', brief: { topic: '현관 정리 요령' }, duration: 20, hasTrack: true,
    lines: [{ start: 0, end: 2, language: 'ko', text: '집을 나설 때 열쇠를 찾느라 바빴어요.' }] }
  const raw = { ...reelExample, items: [
    { id: 'caption', sceneId: 'caption.basic', start: 0, end: 20, params: {} },
    { id: 'hook', sceneId: 'title.hook', start: 1.5, end: 4, params: { text: '집을 나설 때' } },
    { id: 'full', sceneId: 'full.title-card', start: 1, end: 13, params: { title: '정리 요령' } },
    { id: 'full-2', sceneId: 'full.title-card', start: 13, end: 17, params: { title: '열쇠 보관법' } },
    { id: 'cta', sceneId: 'cta.follow', start: 17, end: 20, params: {} },
  ] }
  const result = validateComposition(raw, catalog, input, true, true)
  assert.deepEqual(result, validateComposition(raw, catalog, input, true, true))
  assert.ok(result.repairs.includes('hook'))
  assert.ok(result.repairs.includes('insert'))
  assert.ok(result.repairs.includes('caption_copy'))
  assert.ok(result.warnings.some((message) => message.includes('도입 제목')))
  assert.ok(!result.findings.some(({ code }) => ['hook', 'full', 'insert_total', 'insert_gap', 'caption_copy'].includes(code)))
  assert.equal(result.value.items.find(({ id }) => id === 'hook').start, 0)
})

test('짧더라도 자막 두어 단어를 그대로 쓰면 반복으로 보고 손글씨 크기는 실제 맞춤식을 검사한다', () => {
  const { repeatsCaption, handwritingFits, polishEffectCopy } = require(root + 'effect-copy.ts')
  const catalog = require('../../../packages/scenes/dist/catalog.json')
  const input = { target: 'reel', brief: { topic: '현관 정리 요령' }, duration: 20, hasTrack: true,
    lines: [{ start: 0, end: 2, language: 'ko', text: '셋째, 문 옆에 열쇠를 걸어요.' }] }
  const note = { id: 'note', sceneId: 'prop.sticky-notes', start: 0, end: 2,
    params: { text: '셋째, 문 옆에', size: .2 } }
  assert.ok(repeatsCaption(note.params.text, note, input.lines))
  assert.ok(!repeatsCaption('현관 정리', note, input.lines))
  assert.ok(!repeatsCaption(note.params.text, { start: 3, end: 4 }, input.lines))
  assert.ok(!handwritingFits(note))
  const scene = catalog.scenes.find(({ id }) => id === note.sceneId)
  polishEffectCopy(note, scene, input)
  assert.ok(!repeatsCaption(note.params.text, note, input.lines))
  assert.ok(handwritingFits(note))
})

test('규칙 기반 구성도 얼굴 앞 자리 부족을 고치며 기존 구성 규칙을 지킨다', () => {
  const { validateComposition } = require(root + 'compose-job.ts')
  const { composeReelByRules } = require(root + 'rules-composer.ts')
  const { syntheticComposeLayout } = require(root + 'layout-audit.ts')
  const catalog = require('../../../packages/scenes/dist/catalog.json')
  const input = require('../../../tools/compose/fixtures.json').find(({ id }) => id === 'ko-01')
  const raw = composeReelByRules(input, catalog)
  const context = syntheticComposeLayout(input)
  for (const frame of context.track.frames) {
    if (frame.t >= 3 && frame.t < 4) frame.face = { ...frame.face, cy: .4, w: .4, h: .4 }
  }
  const result = validateComposition(raw, catalog, input, true, false, context)
  assert.deepEqual(result, validateComposition(raw, catalog, input, true, false, context))
  assert.deepEqual(result.findings, [])
  assert.equal(result.layout.before.front, 1)
  assert.equal(result.layout.after.front, 0)
  assert.deepEqual(result.layout.repairs, ['front_layout'])
  assert.ok(result.warnings.some((message) => message.includes('시간을 옮겼어요')))
  const [id] = result.layout.before.frontIssues
  const original = raw.items.find((item) => item.id === id)
  const updated = result.value.items.find((item) => item.id === id)
  assert.equal(updated.sceneId, original.sceneId)
  assert.ok(updated.start > original.start)
})

test('머리 뒤에서 글자 70%를 보여 줄 수 없으면 도입 제목을 앞 층 후보로 바꾼다', () => {
  const { validateComposition } = require(root + 'compose-job.ts')
  const { composeReelByRules } = require(root + 'rules-composer.ts')
  const { syntheticComposeLayout } = require(root + 'layout-audit.ts')
  const catalog = require('../../../packages/scenes/dist/catalog.json')
  const input = require('../../../tools/compose/fixtures.json').find(({ id }) => id === 'mixed-06')
  const raw = composeReelByRules(input, catalog)
  const hook = raw.items.find((item) => item.sceneId.startsWith('title.') && item.start === 0)
  Object.assign(hook, { sceneId: 'R49', params: { text: '대본 읽기' } })
  delete hook.presetId
  const context = syntheticComposeLayout(input)
  for (const frame of context.track.frames) frame.face = { ...frame.face, cy: .15 }
  const result = validateComposition(raw, catalog, input, true, true, context)
  assert.deepEqual(result.layout.before.behindIssues, [hook.id])
  assert.equal(result.layout.after.behind, 0)
  assert.equal(result.layout.after.front, 0)
  assert.ok(result.repairs.includes('behind_visibility'))
  assert.ok(result.warnings.some((message) => message.includes('70%')))
  const replaced = result.value.items.find(({ id }) => id === hook.id)
  assert.equal(replaced.layer, 'front')
  assert.equal(replaced.start, hook.start)
  assert.equal(replaced.end, hook.end)
  assert.ok(!result.findings.some(({ code }) => code === 'hook'))
})

test('완성된 구성에서 대본에 없는 견본과 관형형을 구별해 바로잡는다', () => {
  const { checkScriptSlots } = require(root + 'script-slots.ts')
  const { unfinishedPhrase, fitPhrase } = require(root + 'effect-copy.ts')
  const catalog = require('../../../packages/scenes/dist/catalog.json')
  const input = require('../../../tools/compose/fixtures.json').find(({ id }) => id === 'feat-kw-01')
  const item = { sceneId: 'title.hook', presetId: 'headline-box', start: 0, end: 2, params: { text: '장보기' } }
  const motion = { sceneId: 'motion.m35', start: 12, end: 17, params: { h: '장보기', s3: '마지막 받은' } }
  const plan = { kind: 'reel', items: [item, motion] }
  const counts = checkScriptSlots(plan, catalog, input)
  assert.ok(counts.sample_copy >= 2)
  assert.equal(counts.unfinished_phrase, 1)
  checkScriptSlots(plan, catalog, input, true)
  assert.deepEqual(item.params.lines, ['장보기'])
  assert.notEqual(motion.params.s3, '마지막 받은')
  assert.deepEqual(checkScriptSlots(plan, catalog, input), { sample_copy: 0, unfinished_phrase: 0 })
  const compare = { kind: 'reel', items: [{ sceneId: 'motion.m20', start: 6, end: 11, params: { bd: '', ad: '' } }] }
  checkScriptSlots(compare, catalog, input, true)
  assert.equal(compare.items[0].params.bd, '\u200b')
  assert.equal(compare.items[0].params.ad, '\u200b')
  for (const copy of ['방금 받은', '함께 보는', '내일 먹을', '이미 떠난', '다시 볼']) {
    assert.ok(unfinishedPhrase(copy, input.lines), copy)
  }
  assert.equal(unfinishedPhrase('받은 메시지', input.lines), false)
  assert.equal(unfinishedPhrase('작은 선물', [{ text: '그 선물을 받았어요.' }]), false)
  assert.equal(fitPhrase('장보기 체크리스트', 6), '장보기')
})

test('고리 그래프는 같은 값을 말한 구절을 쓰고 이름 없는 범례는 숨긴다', () => {
  const { normalizeComposition } = require(root + 'normalize.ts')
  const catalog = require('../../../packages/scenes/dist/catalog.json')
  const input = require('../../../tools/compose/fixtures.json').find(({ id }) => id === 'feat-num-01')
  const legend = (lines) => normalizeComposition({ items: [{ sceneId: 'M29', start: 5, end: 11,
    params: { p: '35%', l1: '대본 수치' } }] }, catalog, { ...input, lines }).value.items[0].params.l1
  assert.equal(legend(input.lines), '저장률')
  assert.equal(legend([{ start: 5, end: 11, language: 'ko', text: '35%.' }]), '\u200b')
})
