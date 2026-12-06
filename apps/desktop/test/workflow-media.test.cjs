const { mkdir, mkdtemp, rm, symlink, writeFile } = require('node:fs/promises')
const { tmpdir } = require('node:os')
const { join } = require('node:path')
const { test } = require('node:test')
const assert = require('node:assert/strict')
const { projectMedia } = require('../src/main/electron/media.ts')
const { enginePaths } = require('../src/main/engine/paths.ts')
const { workflowRoute, editTranscript } = require('../src/main/engine/workflow.ts')
const { invokeEngineRoute } = require('../src/main/engine/transport.ts')

const id = '01' + 'A'.repeat(24)

test('프로젝트 영상 프로토콜은 범위만 읽어 주고 쓰기와 바깥 파일을 거절한다', async (t) => {
  const temp = await mkdtemp(join(tmpdir(), 'shortcut-media-'))
  t.after(() => rm(temp, { recursive: true, force: true }))
  const root = join(temp, 'projects'), artifacts = join(root, id, 'artifacts')
  await mkdir(artifacts, { recursive: true })
  const source = join(artifacts, '한글 영상.mp4'), outside = join(temp, 'outside.mp4')
  await Promise.all([writeFile(source, '0123456789'), writeFile(outside, 'private'), writeFile(join(artifacts, 'meta.json'), '{}')])
  const handler = projectMedia(root)
  const call = (path, options) => handler(new Request('sc-media://project/?path=' + encodeURIComponent(path), options))
  for (const [range, text] of [['bytes=2-4', '234'], ['bytes=-2', '89'], ['bytes=8-', '89']]) {
    const reply = await call(source, { headers: { range } })
    assert.equal(reply.status, 206)
    assert.equal(await reply.text(), text)
  }
  assert.equal((await call(source, { method: 'HEAD' })).headers.get('content-length'), '10')
  assert.equal((await call(source, { headers: { range: 'bytes=10-' } })).status, 416)
  assert.equal((await call(source, { method: 'POST', body: 'x' })).status, 405)
  assert.equal((await call(outside)).status, 403)
  assert.equal((await call(join(artifacts, 'meta.json'))).status, 403)
  if (process.platform !== 'win32') {
    const viaLink = join(artifacts, 'link.mp4')
    await symlink(outside, viaLink)
    assert.equal((await call(viaLink)).status, 403)
  }
})

test('공용 라우터는 프로젝트 화면과 최신 스냅샷을 저장한다', async (t) => {
  const root = await mkdtemp(join(tmpdir(), 'shortcut-workflow-'))
  t.after(() => rm(root, { recursive: true, force: true }))
  const paths = enginePaths(root)
  await mkdir(paths.project(id).directory, { recursive: true })
  const catalog = { scenes: [], looks: [] }
  const route = workflowRoute(paths, (value) => assert.equal(value, id), catalog)
  const project = '/v1/projects/' + id
  const call = (method, path, body) => invokeEngineRoute(route, method, path, body)
  assert.deepEqual((await call('GET', '/v1/catalog')).body, catalog)
  assert.equal((await call('GET', project + '/ui-state')).body, null)
  assert.equal((await call('PUT', project + '/ui-state', { step: 10 })).status, 400)
  const state = { step: 2, kind: 'reel', choices: { cut: true, auto: true, full: true, position: 'auto' }, topic: '', keyword: '', template: '', jobs: {} }
  assert.equal((await call('PUT', project + '/ui-state', state)).status, 200)
  assert.deepEqual((await call('GET', project + '/ui-state')).body, state)
  const plan = { schemaVersion: 1, kind: 'reel', seed: 0, output: { width: 1080, height: 1920 }, items: [],
    source: { kind: 'analysis', path: '', durationSec: 5 } }
  const saved = await call('POST', project + '/plans', plan)
  assert.equal(saved.status, 201)
  assert.equal((await call('GET', project + '/plans/latest')).body.id, saved.body.id)
  assert.equal((await call('PUT', '/v1/projects/../transcript', {})).status, 404)
})

test('자막 수정은 기존 단어의 시간과 미수정 구간을 보존한다', () => {
  const segment = { id: 'a', start: 1, end: 3, text: '한 문장', words: [
    { text: '한', start: 1, end: 1.8, p: 0.9 }, { text: '문장', start: 2, end: 3, p: 0.99 },
  ] }
  const original = { segments: [segment] }
  const revised = editTranscript(original, [{ id: 'a', text: '새 문장' }])
  assert.deepEqual(revised.segments[0].words, [{ ...segment.words[0], text: '새' }, segment.words[1]])
  assert.equal(original.segments[0].text, '한 문장')
})
