import assert from 'node:assert/strict'
import { once } from 'node:events'
import { mkdtemp, rm, writeFile } from 'node:fs/promises'
import { createServer } from 'node:http'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { setTimeout as delay } from 'node:timers/promises'
import test from 'node:test'
import { connect } from './client.mjs'

const projectId = '01M00000000000000000000001'
const jobId = '01M00000000000000000000002'
const planId = '01M00000000000000000000003'
const deckId = '01M00000000000000000000004'
const project = `/v1/projects/${projectId}`
const job = `/v1/jobs/${jobId}`
const token = 'fake-engine-for-workflow'
const paused = new Set()
const sample = { id: 'tpl.t041', legacyId: 'T041', name: '카페에서 쓰는 영어', group: 'AI 쓰는 법',
  deck: { schemaVersion: 1, kind: 'cardnews', legacyId: 'T041' } }
const sets = [{ id: 'S1', name: '댓글 유도 기본', description: '댓글과 팔로우를 안내해요.' },
  { id: 'S11', name: '자막 중심 기본', description: '영상 전체에 자막을 넣어요.' }]

async function fakeEngine(t) {
  const folder = await mkdtemp(join(tmpdir(), 'shortcut-mcp-contract-'))
  t.after(() => rm(folder, { recursive: true, force: true }))
  const file = join(folder, 'engine.json')
  const sheet = join(folder, 'contact.jpg')
  const picture = Buffer.from('ffd8ffc0000b080001000101011100ffd9', 'hex')
  await writeFile(sheet, picture)
  const calls = []
  const state = { consentAt: '2026-12-06', mode: 'preview', status: 'completed', scenes: [] }
  const server = createServer(async (request, response) => {
    const { method, url } = request
    const buffers = []
    for await (const chunk of request) buffers.push(chunk)
    const body = buffers.length ? JSON.parse(Buffer.concat(buffers)) : undefined
    calls.push({ method, url, body })
    const send = (value, status = 200) => response.writeHead(status).end(JSON.stringify(value))
    if (request.headers.authorization !== 'Bearer ' + token) return send({}, 401)
    if (paused.has(url)) await delay(2_300)
    if (url === '/v1/health') return send({ apiVersion: 'v1', engineVersion: '0.1.0', runtime: { models: { whisperMedium: 'ready' } } })
    if (url === '/v1/settings') return send({ consentAt: state.consentAt, model: 'medium', look: 'clean' })
    if (url === '/v1/projects') return send({ id: projectId }, 201)
    if (url === '/v1/catalog') return send({ scenes: state.scenes, templates: [sample], sets })
    if (url === project + '/decks') return send({ id: deckId }, 201)
    if (url === '/v1/jobs') return send({ id: jobId }, 202)
    if (url === job) return send({ id: jobId, projectId, type: state.mode, status: state.status,
      input: { compactContact: true }, progress: { percent: 62, message: '만들고 있어요.' } })
    if (url === job + '/result') return send({ artifacts: [{ kind: 'image', path: sheet }, { kind: 'image', path: sheet + '.extra' }] })
    if (url === job + '/open') return send({ path: join(folder, 'result.mp4') })
    if (url === project + '/composition/brief') return send({ text: '공용 구성 요청서', duration: 20 })
    if (url === project + '/graphic-plan') return send({ planId, plan: { source: { kind: 'graphic' } } }, 201)
    if (url === project + '/set-plan') return send({ planId, plan: { source: { kind: 'analysis' } } }, 201)
    if (url === project + '/composition/submit') {
      if (!body.document.schemaVersion) return send({ error: { message: '필수 키를 확인하고 다시 제출해 주세요.' } }, 400)
      return send({ ...(body.target === 'reel' ? { planId } : { deckId }), warnings: ['장면 시간 경고'] }, 201)
    }
    return send({}, 404)
  })
  server.listen(0, '127.0.0.1')
  await once(server, 'listening')
  t.after(() => server.closeAllConnections())
  t.after(() => server.close())
  await writeFile(file, JSON.stringify({ schemaVersion: 1, port: server.address().port, token }), { mode: 0o600 })
  const client = await connect(t, { SHORTCUT_ENGINE_FILE: file })
  return { client, state, calls, sheet, picture, source: join(folder, 'source.mov') }
}

test('MCP 도구가 등록되고 나머지 작업 도구는 엔진 계약대로 요청한다', async (t) => {
  const { client, state, calls, sheet, picture, source } = await fakeEngine(t)
  const { tools } = await client.listTools()
  assert.deepEqual(tools.map(({ name }) => name).sort(), ['cardnews_start', 'compose_auto', 'compose_brief', 'deck_submit', 'graphic_reel_new',
    'job_wait', 'plan_submit', 'preview_result', 'preview_start', 'reel_reframe', 'reel_start', 'render_start', 'result_open',
    'scenes_list', 'set_apply', 'sets_list', 'shortcut_status'])
  async function call(name, args) {
    const start = performance.now()
    const result = await client.callTool({ name, arguments: args })
    assert.equal(result.isError ?? false, false, result.content[0].text)
    assert.ok(performance.now() - start < 2000)
    assert.match(result.content[0].text, /[가-힣]/u)
    return result
  }
  assert.deepEqual((await call('reel_start', { sourcePath: source, cut: false })).structuredContent, { projectId, jobId })
  assert.deepEqual(calls.find(({ url }) => url === '/v1/jobs').body.input, { model: 'medium', cut: { enabled: false } })
  await call('reel_reframe', { projectId, enabled: false })
  assert.deepEqual(calls.at(-1).body.input, { steps: ['reframe'], reframe: false })
  const graphic = await call('graphic_reel_new', { assets: 'M03,m31 M32', texts: [{ h: '조회수' }, null, {}], sfx: false })
  assert.deepEqual(graphic.structuredContent, { projectId, planId, plan: { source: { kind: 'graphic' } } })
  assert.deepEqual(calls.at(-1).body, { scenes: [{ id: 'M3', texts: { h: '조회수' } }, { id: 'M31' }, { id: 'M32', texts: {} }], sfx: false })
  assert.equal((await call('job_wait', { jobId })).structuredContent.status, 'completed')
  assert.equal((await call('compose_brief', { projectId })).structuredContent.text, '공용 구성 요청서')
  assert.equal((await call('plan_submit', { projectId, plan: { schemaVersion: 1 } })).structuredContent.planId, planId)
  await call('plan_submit', { projectId, plan: { schemaVersion: 1 }, jumpcut: 'light' })
  assert.equal(calls.at(-1).body.document.jumpcut, 'light')
  assert.deepEqual((await call('sets_list', { query: 's01' })).structuredContent.sets, [sets[0]])
  assert.deepEqual((await call('sets_list', {})).structuredContent.sets, sets)
  assert.equal((await call('set_apply', { projectId, setId: 'S11', planId })).structuredContent.planId, planId)
  assert.deepEqual(calls.at(-1), { method: 'POST', url: project + '/set-plan', body: { setId: 'S11', planId } })
  assert.equal((await call('deck_submit', { projectId, deck: { schemaVersion: 1 } })).structuredContent.deckId, deckId)
  const rejected = await client.callTool({ name: 'plan_submit', arguments: { projectId, plan: {} } })
  assert.equal(rejected.isError, true)
  assert.match(rejected.content[0].text, /필수 키/u)
  assert.equal((await call('compose_auto', { projectId })).structuredContent.jobId, jobId)
  await call('compose_auto', { projectId, jumpcut: 'strong' })
  assert.equal(calls.at(-1).body.input.jumpcut, 'strong')
  state.consentAt = null
  const noConsent = await client.callTool({ name: 'compose_auto', arguments: { projectId } })
  assert.equal(noConsent.isError, true)
  assert.match(noConsent.content[0].text, /동의/u)
  await call('preview_start', { projectId, planId, times: [1] })
  assert.deepEqual(calls.at(-1).body.input, { planId, times: [1], mode: 'stills', compactContact: true })
  const result = await call('preview_result', { jobId })
  assert.deepEqual(result.content.filter(({ type }) => type === 'image'),
    [{ type: 'image', mimeType: 'image/jpeg', data: picture.toString('base64') }])
  assert.equal(result.structuredContent.path, sheet)
  await call('render_start', { projectId, planId, outputName: '완성 영상' })
  assert.equal(calls.at(-1).body.type, 'render')
  assert.match((await call('result_open', { jobId })).structuredContent.path, /result\.mp4$/u)
  await call('cardnews_start', { topic: '표현 비교', provider: 'rules' })
  assert.equal(calls.at(-1).body.input.target, 'cardnews')
  await call('cardnews_start', { projectId, deckId, outputName: '표현 비교' })
  assert.equal(calls.at(-1).body.type, 'cardnews')
  const list = await call('scenes_list', { category: 'card', template: '41' })
  assert.deepEqual(list.structuredContent.templates, [{ id: sample.id, legacyId: sample.legacyId, name: sample.name, group: sample.group }])
  const example = await call('cardnews_start', { template: 't041' })
  assert.deepEqual(example.structuredContent, { projectId, deckId, templateId: sample.id })
  assert.deepEqual(calls.at(-1).body, sample.deck)
  await call('cardnews_start', { template: '041', topic: '식당에서 쓰는 영어', provider: 'rules', projectId })
  assert.equal(calls.at(-1).body.input.templateId, sample.id)
})

test('짧은 도구가 느린 엔진에 2초 전에 응답하고 job_wait가 지정 시간과 다음 행동을 지킨다', async (t) => {
  const { client, state } = await fakeEngine(t)
  state.status = 'working'
  let start = performance.now()
  const pending = await client.callTool({ name: 'job_wait', arguments: { jobId, seconds: 0.45 } })
  assert.ok(performance.now() - start >= 350 && performance.now() - start < 1200)
  assert.match(pending.content[0].text, /job_wait를 다시/u)
  const tooLong = await client.callTool({ name: 'job_wait', arguments: { jobId, seconds: 41 } })
  assert.equal(tooLong.isError, true)
  state.status = 'input_required'
  const needsInput = await client.callTool({ name: 'job_wait', arguments: { jobId } })
  assert.match(needsInput.content[0].text, /앱에서 답한 뒤/u)
  paused.add('/v1/catalog')
  t.after(() => paused.delete('/v1/catalog'))
  start = performance.now()
  const slow = await client.callTool({ name: 'scenes_list', arguments: {} })
  assert.equal(slow.isError, true)
  assert.ok(performance.now() - start < 2000)
  assert.match(slow.content[0].text, /잠시 뒤 만들기 진행을 다시 확인/u)
})

test('장면 번호 앞글자로 효과와 모션을 구분하고 숫자만 넣으면 두 묶음을 돌려준다', async (t) => {
  const { state, client } = await fakeEngine(t)
  state.scenes = [
    { id: 'motion.m05', name: '모션 예시', category: 'motion', uses: ['any'], legacyId: 'M05',
      presets: [{ id: 'alternate', legacyId: 'R40', options: {} }] },
    { id: 'camera.punch-in', name: '빠른 확대', category: 'camera', uses: ['hook'],
      presets: [{ id: 'fast', legacyId: 'R05', options: { scale: 1.45 } }] },
  ]
  const lookup = async (query) => (await client.callTool({ name: 'scenes_list', arguments: { query } })).structuredContent
  assert.deepEqual((await lookup('r5')).scenes.map(({ presets }) => presets[0].legacyId), ['R05'])
  assert.deepEqual((await lookup('M05')).scenes.map(({ legacyId }) => legacyId), ['M05'])
  const both = await lookup('05')
  assert.equal(both.groups.motion[0].legacyId, 'M05')
  assert.equal(both.groups.effects[0].presets[0].legacyId, 'R05')
  const alias = await lookup('R40')
  assert.equal(alias.groups.effects[0].presets[0].legacyId, 'R40')
  assert.deepEqual(alias.groups.motion, [])
})
