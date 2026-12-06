const assert = require('node:assert/strict')
const { mkdtemp, readFile, rm, stat } = require('node:fs/promises')
const { tmpdir } = require('node:os')
const { join } = require('node:path')
const { request } = require('node:http')
const { test } = require('node:test')
const { startEngine } = require('../src/main/engine/service.ts')

async function fixture(t, options = {}) {
  const directory = await mkdtemp(join(tmpdir(), 'short-cut-engine-'))
  t.after(() => rm(directory, { recursive: true, force: true }))
  const engine = await startEngine({ dataDirectory: directory, engineVersion: '0.1.0', ...options })
  t.after(() => engine.stop())
  const file = join(directory, 'engine.json')
  const info = JSON.parse(await readFile(file, 'utf8'))
  return { directory, engine, file, info, call: makeClient(info) }
}

function makeClient(info) {
  return (path, { method = 'GET', headers = {}, body, json } = {}) => new Promise((resolve, reject) => {
    let receivedResponse = false
    const req = request({
      host: '127.0.0.1', port: info.port, path, method,
      headers: { Authorization: `Bearer ${info.token}`, ...headers },
    }, async (res) => {
      receivedResponse = true
      try {
        const chunks = []
        for await (const chunk of res) chunks.push(chunk)
        resolve({ status: res.statusCode, headers: res.headers, body: JSON.parse(Buffer.concat(chunks)) })
      } catch (error) {
        reject(error)
      }
    })
    req.on('error', (error) => {
      if (!receivedResponse) reject(error)
    })
    req.end(json === undefined ? body : JSON.stringify(json))
  })
}

function expectError(response, status, code) {
  assert.equal(response.status, status)
  assert.deepEqual(Object.keys(response.body), ['error'])
  const error = response.body.error
  assert.equal(error.code, code)
  assert.match(error.message, /[가-힣]/)
  assert.equal(typeof error.retryable, 'boolean')
}

test('엔진 파일의 정확한 필드와 권한, 상태 응답 및 정상 종료', async (t) => {
  const { engine, file, info, call } = await fixture(t)
  assert.deepEqual(info, {
    schemaVersion: 1, apiVersion: 'v1', pid: process.pid, port: info.port,
    token: info.token, startedAt: info.startedAt, engineVersion: '0.1.0',
  })
  assert.ok(info.port > 0)
  assert.match(info.token, /^[A-Za-z0-9_-]{43}$/)
  assert.equal(info.startedAt, new Date(info.startedAt).toISOString())
  if (process.platform === 'darwin') assert.equal((await stat(file)).mode & 0o777, 0o600)
  const response = await call('/v1/health')
  assert.equal(response.status, 200)
  assert.deepEqual(response.body, {
    apiVersion: 'v1', engineVersion: '0.1.0', runtime: { python: 'missing', models: 'missing' },
  })
  await engine.stop()
  await assert.rejects(stat(file), { code: 'ENOENT' })
})

test('토큰, Host, Origin 검사와 CORS 헤더 부재', async (t) => {
  const { call } = await fixture(t)
  for (const [headers, status, code] of [
    [{ Authorization: '' }, 401, 'unauthorized'],
    [{ Authorization: 'Bearer wrong' }, 401, 'unauthorized'],
    [{ Host: 'localhost.invalid' }, 403, 'forbidden_host'],
    [{ Origin: '' }, 403, 'forbidden_origin'],
  ]) {
    const response = await call('/v1/health', { headers })
    expectError(response, status, code)
    assert.ok(Object.keys(response.headers).every((name) => !name.startsWith('access-control-')))
  }
  expectError(await call('/v1/unknown'), 404, 'not_found')
})

test('본문 1 MiB 초과를 413으로 거절한다', async (t) => {
  const { call } = await fixture(t)
  const size = 1024 * 1024 + 1
  const response = await call('/v1/health', {
    method: 'POST', headers: { 'Content-Length': String(size) },
  })
  expectError(response, 413, 'body_too_large')
  expectError(await call('/v1/health', {
    method: 'POST', headers: { 'Transfer-Encoding': 'chunked' }, body: Buffer.alloc(size),
  }), 413, 'body_too_large')
})

test('프로젝트 생성과 조회, 최근 목록, 입력 검증', async (t) => {
  const { call, directory } = await fixture(t)
  assert.deepEqual((await call('/v1/projects')).body, [])
  const created = await call('/v1/projects', { method: 'POST', json: { kind: 'reel', sourcePath: join(directory, '한글 원본.mp4') } })
  assert.equal(created.status, 201)
  assert.match(created.body.id, /^[0-9A-HJKMNP-TV-Z]{26}$/)
  assert.equal(created.body.title, '제목 없는 프로젝트')
  assert.deepEqual((await call(`/v1/projects/${created.body.id}`)).body, created.body)
  const persisted = JSON.parse(await readFile(join(directory, 'projects', created.body.id, 'project.json'), 'utf8'))
  assert.deepEqual(persisted, { schemaVersion: 1, ...created.body })
  for (const json of [
    { kind: 'other' }, { kind: 'reel', sourcePath: 'relative.mp4' }, { kind: 'reel', title: '가'.repeat(101) },
    { kind: 'cardnews', extra: 1 }, null,
  ]) {
    expectError(await call('/v1/projects', { method: 'POST', json }), 400, 'invalid_input')
  }
  expectError(await call('/v1/projects', { method: 'POST', body: '{' }), 400, 'invalid_input')
  expectError(await call('/v1/projects/invalid'), 400, 'invalid_input')
  expectError(await call('/v1/projects/00000000000000000000000000'), 404, 'not_found')
  for (let index = 0; index < 51; index++) {
    assert.equal((await call('/v1/projects', { method: 'POST', json: { kind: 'cardnews', title: `제목 ${index}` } })).status, 201)
  }
  const list = (await call('/v1/projects')).body
  assert.equal(list.length, 50)
  assert.equal(list[0].title, '제목 50')
  assert.equal(list.at(-1).title, '제목 1')
})

test('재시작 시 프로젝트 색인을 복원하고 중단된 작업을 실패로 영속한다', async (t) => {
  const { call, directory, engine, file } = await fixture(t)
  const project = (await call('/v1/projects', { method: 'POST', json: { kind: 'reel' } })).body
  const { mkdir, writeFile } = require('node:fs/promises')
  const now = new Date().toISOString()
  const jobs = ['working', 'input_required', 'completed'].map((status, index) => ({
    id: String(index + 1).padStart(26, '0'), projectId: project.id, type: 'selftest', status,
    input: {}, progress: { stage: 'queued', percent: null, message: '작업을 기다립니다.' },
    createdAt: now, updatedAt: now,
    ...(status === 'input_required' ? { question: { prompt: '계속할까요?', schema: {} } } : {}),
  }))
  for (const job of jobs) {
    const path = join(directory, 'projects', project.id, 'jobs', job.id)
    await mkdir(path, { recursive: true })
    await writeFile(join(path, 'job.json'), JSON.stringify(job))
  }
  await engine.stop()
  const restart = await startEngine({ dataDirectory: directory, engineVersion: '0.1.0' })
  try {
    const info = JSON.parse(await readFile(file, 'utf8'))
    assert.deepEqual((await makeClient(info)(`/v1/projects/${project.id}`)).body, project)
    for (const original of jobs) {
      const job = JSON.parse(await readFile(join(directory, 'projects', project.id, 'jobs', original.id, 'job.json'), 'utf8'))
      if (original.status === 'completed') {
        assert.deepEqual(job, original)
      } else {
        assert.equal(job.status, 'failed')
        assert.equal(job.error.code, 'engine_restarted')
        assert.equal(job.error.retryable, true)
        assert.equal(job.question, undefined)
      }
    }
  } finally {
    await restart.stop()
  }
})

test('진행률 파일 쓰기는 250ms 간격을 지키고 상태 전환은 즉시 저장한다', async (t) => {
  const { directory } = await fixture(t)
  const { enginePaths } = require('../src/main/engine/paths.ts')
  const { Store } = require('../src/main/engine/store.ts')
  const { setTimeout: delay } = require('node:timers/promises')
  const paths = enginePaths(directory)
  const store = await Store.load(paths)
  const project = await store.createProject({ kind: 'reel' })
  const job = await store.createJob({ projectId: project.id, type: 'selftest', input: {} })
  const progress = (percent) => ({ stage: 'check', percent, message: '확인하는 중입니다.' })
  await store.updateProgress(job.id, progress(1))
  await store.updateProgress(job.id, progress(2))
  const saved = async () => JSON.parse(await readFile(paths.job(project.id, job.id).info.file, 'utf8'))
  assert.equal((await saved()).progress.percent, 1)
  await delay(260)
  await store.updateProgress(job.id, progress(3))
  assert.equal((await saved()).progress.percent, 3)
  await store.updateJob(job.id, (current) => ({ ...current, status: 'cancelled' }))
  assert.equal((await saved()).status, 'cancelled')
})
