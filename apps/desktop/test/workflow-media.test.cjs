const { mkdir, mkdtemp, rm, symlink, writeFile } = require('node:fs/promises')
const { tmpdir } = require('node:os')
const { join } = require('node:path')
const { test } = require('node:test')
const assert = require('node:assert/strict')
const { projectMedia, bundledAssets } = require('../src/main/electron/media.ts')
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

test('설정 응답과 파일에는 키가 들어가지 않고 공급자 응답에는 가린 값만 있다', async (t) => {
  const { readFile } = require('node:fs/promises')
  const { createDesktopSettings } = require('../src/main/engine/settings-ui.ts')
  const { composeCredentials } = require('../src/main/engine/compose/credentials.ts')
  const root = await mkdtemp(join(tmpdir(), 'shortcut-preferences-'))
  t.after(() => rm(root, { recursive: true, force: true }))
  const paths = enginePaths(root)
  const key = 'test-credential-should-never-appear'
  const credentials = composeCredentials(paths.composeCredentials, {
    usable: () => true, encrypt: (str) => Buffer.from(str).map((byte) => byte ^ 42),
    decrypt: (bytes) => Buffer.from(bytes).map((byte) => byte ^ 42).toString(),
  })
  const settings = await createDesktopSettings(paths, root, credentials, false)
  const call = (method, path, body) => invokeEngineRoute(settings.route, method, path, body)
  assert.equal((await call('PUT', '/v1/settings', { consentAt: 'accepted', fps: 60 })).body.fps, 60)
  assert.equal((await call('PUT', '/v1/settings', { key })).status, 400)
  for (const output of [
    await call('PUT', '/v1/secrets/openai-api', { key }),
    await call('GET', '/v1/settings'), await call('GET', '/v1/providers'),
    await readFile(paths.uiSettings.file, 'utf8'), await readFile(paths.composeCredentials.file, 'utf8'),
  ]) assert.doesNotMatch(JSON.stringify(output), /test-credential-should-never-appear/u)
  assert.equal(await credentials.masked('openai-api'), 'test…pear')
  assert.equal((await call('PUT', '/v1/secrets/openai-api', { key: null })).body.saved, false)
  assert.equal(await credentials.get('openai-api'), undefined)
})

test('보관함이 늦게 열리면 2초 안에 안전하게 응답하고 늦은 키는 저장하지 않는다', async (t) => {
  const { readFile } = require('node:fs/promises')
  const { setTimeout: delay } = require('node:timers/promises')
  const { createDesktopSettings } = require('../src/main/engine/settings-ui.ts')
  const { composeCredentials } = require('../src/main/engine/compose/credentials.ts')
  const root = await mkdtemp(join(tmpdir(), 'shortcut-key-timeout-'))
  t.after(() => rm(root, { recursive: true, force: true }))
  const paths = enginePaths(root)
  let locked = false
  const finished = Promise.withResolvers()
  const cipher = {
    usable: () => true,
    encrypt: async (key) => {
      if (locked) await finished.promise
      return Buffer.from(key).map((byte) => byte ^ 42)
    },
    decrypt: async (bytes) => Buffer.from(bytes).map((byte) => byte ^ 42).toString(),
  }
  const credentials = composeCredentials(paths.composeCredentials, cipher)
  const settings = await createDesktopSettings(paths, root, credentials, false)
  const call = (method, path, body) => invokeEngineRoute(settings.route, method, path, body)
  const route = '/v1/secrets/anthropic-api'
  await credentials.set('anthropic-api', 'demo-first-example-1234')
  locked = true
  const ran = performance.now()
  const started = call('PUT', route, { key: 'demo-replacement-example-5678' })
  const keepAlive = delay(2_000, undefined, { signal: t.signal }).catch(() => undefined)
  try {
    assert.equal((await call('GET', '/v1/settings')).status, 200)
    const rejected = await started
    assert.equal(rejected.status, 503)
    assert.equal(rejected.body.error.code, 'storage_unavailable')
    assert.ok(performance.now() - ran < 2_000)
  } finally { finished.resolve(); await keepAlive }
  assert.equal(await credentials.masked('anthropic-api'), 'demo…1234')
  locked = false
  assert.deepEqual((await call('PUT', route, { key: 'demo-retry-example-9876' })).body, { saved: true })
  const state = (await call('GET', '/v1/providers')).body.find(({ id }) => id === 'anthropic-api')
  assert.deepEqual(state, { id: 'anthropic-api', status: 'ready', masked: 'demo…9876' })
  assert.doesNotMatch(await readFile(paths.composeCredentials.file, 'utf8'), /demo-retry-example-9876/u)
  assert.deepEqual((await call('PUT', route, { key: null })).body, { saved: false })
  assert.equal(await credentials.get('anthropic-api'), undefined)
})


test('장소 미리보기 PNG를 제공하며 다른 3D 자원과 외부 파일은 거절한다', async (t) => {
  const temp = await mkdtemp(join(tmpdir(), 'shortcut-place-preview-'))
  t.after(() => rm(temp, { recursive: true, force: true }))
  const root = join(temp, 'scenes'), folder = join(root, 'three', 'gwanghwamun')
  await mkdir(folder, { recursive: true })
  await writeFile(join(folder, 'preview.png'), 'place-preview')
  const handler = bundledAssets(root)
  const call = (path, options) => handler(new Request(`sc-assets://bundle/${path}`, options))
  const image = await call('three/gwanghwamun/preview.png')
  assert.equal(image.status, 200)
  assert.equal(image.headers.get('content-type'), 'image/png')
  assert.equal(await image.text(), 'place-preview')
  assert.equal((await call('three/gwanghwamun/preview.png', { method: 'HEAD' })).status, 200)
  assert.equal((await call('three/missing/preview.png')).status, 404)
  for (const path of ['three/gwanghwamun/scene.js', 'three/gwanghwamun/topics.json',
    'three/gwanghwamun/other.png', 'three/gwanghwamun%2f..%2f..%2fsecret.png']) {
    assert.equal((await call(path)).status, 403, path)
  }
  if (process.platform !== 'win32') {
    await mkdir(join(root, 'three', 'linked'))
    const outside = join(temp, 'private.png')
    await writeFile(outside, 'private')
    await symlink(outside, join(root, 'three', 'linked', 'preview.png'))
    assert.equal((await call('three/linked/preview.png')).status, 403)
  }
})
