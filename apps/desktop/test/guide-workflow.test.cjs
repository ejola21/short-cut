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
  assert.deepEqual(guide.choices, { cut: true, auto: true, position: 'auto', full: true })
  guide.step = 4
  guide.choices = { cut: false, auto: false, position: 'bottom', full: false }
  const updates = []
  const begin = await api.start('project', 'analyze', { model: prefs.model })
  guide.jobs.analysis = begin.id
  const { state } = await createReelPreview(api, 'project', guide, prefs, catalog, () => {}, async (next) => updates.push(next))
  assert.equal(state.step, 5)
  const sequence = calls.filter(({ method, path }) => method === 'POST' && path === '/v1/jobs').map(({ body }) => body)
  assert.deepEqual(sequence.map(({ type }) => type), ['analyze', 'analyze', 'preview'])
  assert.deepEqual(sequence[1].input, { cut: { enabled: false }, steps: ['plan_cuts', 'apply_cuts', 'track'] })
  assert.equal(calls.find(({ path }) => path.endsWith('/plans')).body.items[0].params.position, 'bottom')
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
