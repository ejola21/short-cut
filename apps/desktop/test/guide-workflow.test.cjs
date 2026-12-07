const { test } = require('node:test')
const assert = require('node:assert/strict')
const { createReelPreview, newGuide, workflowApi } = require('../src/renderer/workflow.ts')
const prefs = { fps: 60, look: 'bold', sfx: false, model: 'small' }
const catalog = { scenes: [{ id: 'caption.basic', layout: {} }] }

function fake() {
  const calls = [], jobs = new Map()
  const api = workflowApi({ api: { async request(method, path, body) {
    calls.push({ method, path, body })
    if (path === '/v1/jobs') {
      const id = 'job' + jobs.size
      const job = { id, status: 'completed', ...body }
      jobs.set(id, job)
      return { status: 202, body: job }
    }
    if (path.startsWith('/v1/jobs/')) return { status: 200, body: jobs.get(path.split('/').at(-1)) }
    if (path.endsWith('/analysis')) return { status: 200, body: { transcript: { durationSec: 20, segments: [{}] } } }
    if (path.endsWith('/plans')) return { status: 201, body: { id: 'plan' } }
    return { status: 404, body: { error: { code: 'not_found' } } }
  } } })
  return { api, calls }
}

test('직접 고르기는 분석과 컷 다시 만들기 뒤 계획을 저장하고 정지 미리보기를 만든다', async () => {
  const { api, calls } = fake()
  const guide = newGuide('reel')
  assert.deepEqual(guide.choices, { cut: true, auto: true, position: 'auto', full: true, jumpcut: 'none' })
  guide.step = 4
  guide.choices = { cut: false, auto: false, position: 'bottom', full: false, jumpcut: 'strong' }
  const updates = []
  const begin = await api.start('project', 'analyze', { model: prefs.model })
  guide.jobs.analysis = begin.id
  const { state } = await createReelPreview(api, 'project', guide, prefs, catalog, () => {}, async (next) => updates.push(next))
  assert.equal(state.step, 5)
  const sequence = calls.filter(({ method, path }) => method === 'POST' && path === '/v1/jobs').map(({ body }) => body)
  assert.deepEqual(sequence.map(({ type }) => type), ['analyze', 'analyze', 'preview'])
  assert.deepEqual(sequence[1].input, { cut: { enabled: false }, steps: ['plan_cuts', 'apply_cuts', 'track', 'reframe'] })
  assert.equal(calls.find(({ path }) => path.endsWith('/plans')).body.items[0].params.position, 'bottom')
  assert.equal(calls.find(({ path }) => path.endsWith('/plans')).body.jumpcut, 'strong')
  assert.ok(updates.at(-1).jobs.stills)
})

test('엔진 오류는 응답 코드로 전달하며 이미 시작한 분석을 중복 실행하지 않는다', async () => {
  const { api, calls } = fake()
  await assert.rejects(api.request('GET', '/missing'), { code: 'not_found' })
  const job = await api.start('project', 'analyze', { model: prefs.model })
  const guide = { ...newGuide('reel'), jobs: { analysis: job.id }, choices: { ...newGuide('reel').choices, auto: false } }
  await createReelPreview(api, 'project', guide, prefs, catalog, () => {}, async () => {})
  assert.equal(calls.filter(({ body }) => body?.type === 'analyze').length, 1)
})

test('컷 되살리기는 원본 구간을 빠짐없이 잇고 자막과 마지막 항목의 끝점을 옮긴다', () => {
  const { planAfterRecut, withRestoredCuts } = require('../src/renderer/workflow.ts')
  const original = { schemaVersion: 1, sourceDurationSec: 10, keeps: [{ start: 0, end: 3 }, { start: 5, end: 10 }],
    cuts: [{ start: 3, end: 5, reason: 'silence', detail: '쉼' }], outputDurationSec: 8, params: {} }
  const updated = withRestoredCuts(original, new Set([0]))
  assert.deepEqual(updated.keeps, [{ start: 0, end: 10 }])
  assert.deepEqual(updated.cuts, [])
  assert.equal(updated.outputDurationSec, 10)
  assert.deepEqual(planAfterRecut({ source: { durationSec: 8 }, items: [{ start: 0, end: 8 }, { start: 6, end: 8 }] },
    original, updated).items, [{ start: 0, end: 10 }, { start: 8, end: 10 }])
})

test('장면 바꾸기는 시간과 식별자를 유지하고 새 장면의 옵션을 채운다', () => {
  const { replaceScene, editTextField, textFields } = require('../src/renderer/workflow.ts')
  const item = { id: 'hook', sceneId: 'title.hook', start: 0, end: 2.5, params: {} }
  const scene = { id: 'title.pill', layerHint: 'front', options: { properties: { text: { default: '새 제목' } } } }
  assert.deepEqual(replaceScene({ items: [item] }, scene, 'hook').items, [
    { ...item, sceneId: 'title.pill', layer: 'front', params: { text: '새 제목' } },
  ])
  const params = { examples: [{ text: '영어' }] }
  const [field] = textFields(params, 'examples[].text')
  assert.deepEqual(editTextField(params, field.keys, '수정'), { examples: [{ text: '수정' }] })
  assert.deepEqual(params, { examples: [{ text: '영어' }] })
})

test('모션 장면은 번호로 찾고 말 사이의 빈 구간에 놓는다', () => {
  const { matchesMotion } = require('../src/shared/scene-ref.ts')
  const { motionWindow } = require('../src/shared/motion-window.ts')
  const { replaceScene } = require('../src/renderer/workflow.ts')
  const { catalogSummary } = require('../src/main/engine/compose/rules.ts')
  const scene = { id: 'motion.m01', name: '글자 한 방', category: 'motion', kind: 'overlay',
    group: '글자 모션', legacyId: 'M01', layerHint: 'front', defaultDuration: 6,
    options: { properties: { l1: { default: '움직이면' } } } }
  for (const query of ['M01', '01', '1', '글자']) assert.ok(matchesMotion(scene, query))
  for (const query of ['M10', '10', '사진']) assert.ok(!matchesMotion(scene, query))
  assert.equal(catalogSummary({ scenes: [scene] }, 'reel', true), '')
  const placement = motionWindow(20, scene.defaultDuration, [{ start: 0, end: 4 }, { start: 7, end: 20 }])
  const plan = { items: [], source: { durationSec: 20 } }
  assert.deepEqual(placement, { start: 4, end: 7 })
  const [item] = replaceScene(plan, scene, undefined, undefined, placement).items
  assert.deepEqual({ ...item, id: 'sample' }, {
    id: 'sample', sceneId: 'motion.m01', start: 4, end: 7, layer: 'front', params: { l1: '움직이면' },
  })
})

test('릴리컷 번호는 접두사를 보존하고 장면과 프리셋으로 푼다', () => {
  const { resolveRef } = require('../src/shared/scene-ref.ts')
  const catalog = { scenes: [
    { id: 'camera.punch-in', presets: [{ id: 'fast', legacyId: 'R05' }] },
    { id: 'motion.chart', legacyId: 'M03' },
  ] }
  for (const ref of ['R5', 'r05', 'camera.punch-in#fast']) {
    assert.deepEqual(resolveRef(catalog, ref), { sceneId: 'camera.punch-in', presetId: 'fast' })
  }
  for (const ref of ['M3', 'M03']) assert.deepEqual(resolveRef(catalog, ref), { sceneId: 'motion.chart' })
  for (const ref of ['5', 'R3', 'camera.punch-in#unknown']) assert.equal(resolveRef(catalog, ref), undefined)
})
