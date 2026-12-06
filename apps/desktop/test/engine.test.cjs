const assert = require('node:assert/strict')
const { mkdtemp, readFile, rm, stat, writeFile } = require('node:fs/promises')
const { tmpdir } = require('node:os')
const { join } = require('node:path')
const { request } = require('node:http')
const { test } = require('node:test')
const { startEngine } = require('../src/main/engine/service.ts')

async function fixture(t, options = {}) {
  const directory = await mkdtemp(join(tmpdir(), 'short-cut-engine-'))
  let engine
  t.after(async () => {
    await engine?.stop()
    await rm(directory, { recursive: true, force: true })
  })
  engine = await startEngine({ dataDirectory: directory, engineVersion: '0.1.0', nativeEnvironment: {}, ...options })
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
    apiVersion: 'v1', engineVersion: '0.1.0', runtime: { tools: { ffmpeg: 'missing', whisper: 'missing' }, models: { whisperSmall: 'missing', whisperMedium: 'missing' } },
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
  const sourcePath = join(directory, '한글 원본.mp4')
  await writeFile(sourcePath, '원본 파일')
  const created = await call('/v1/projects', { method: 'POST', json: { kind: 'reel', sourcePath } })
  assert.equal(created.status, 201)
  assert.match(created.body.id, /^[0-9A-HJKMNP-TV-Z]{26}$/)
  assert.equal(created.body.title, '제목 없는 프로젝트')
  assert.deepEqual((await call(`/v1/projects/${created.body.id}`)).body, created.body)
  const persisted = JSON.parse(await readFile(join(directory, 'projects', created.body.id, 'project.json'), 'utf8'))
  assert.deepEqual(persisted, { schemaVersion: 1, ...created.body })
  const imported = join(directory, 'projects', created.body.id, 'inputs', 'source.mp4')
  assert.equal(await readFile(imported, 'utf8'), '원본 파일')
  if (process.platform !== 'win32') assert.equal((await stat(imported)).ino, (await stat(sourcePath)).ino)
  for (const json of [
    { kind: 'other' }, { kind: 'reel', sourcePath: 'relative.mp4' }, { kind: 'reel', title: '가'.repeat(101) },
    { kind: 'reel', sourcePath: join(directory, 'missing.mp4') }, { kind: 'cardnews', extra: 1 }, null,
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

const { performance } = require('node:perf_hooks')
const { setTimeout: delay } = require('node:timers/promises')
const { spawn } = require('node:child_process')
const { once } = require('node:events')
const { Worker } = require('node:worker_threads')

const post = (call, path, json) => call(path, { method: 'POST', json })
const createProject = async (call) => {
  const result = await post(call, '/v1/projects', { kind: 'reel' })
  assert.equal(result.status, 201)
  return result.body
}
const startJob = (call, projectId, type, input = {}) => post(call, '/v1/jobs', { projectId, type, input })
const jobPath = (id, suffix = '') => `/v1/jobs/${id}${suffix}`

async function waitForJob(call, id, statuses, milliseconds = 6000) {
  const end = performance.now() + milliseconds
  do {
    const response = await call(jobPath(id))
    assert.equal(response.status, 200)
    if (statuses.includes(response.body.status)) return response.body
    await delay(10)
  } while (performance.now() < end)
  assert.fail(`작업 ${id}의 예상 상태에 도달하지 못했습니다.`)
}

test('selftest 응답, 입력 대기, 결과 파일, 재시작 후 결과 복원', async (t) => {
  const { call, directory, engine, file } = await fixture(t)
  const project = await createProject(call)
  const response = await startJob(call, project.id, 'selftest', { ask: true })
  assert.equal(response.status, 202)
  const { id } = response.body
  assert.equal(response.body.status, 'working')
  assert.equal(response.body.progress.stage, 'queued')
  expectError(await call(jobPath(id, '/result')), 409, 'job_not_completed')
  expectError(await post(call, jobPath(id, '/input'), { answer: true }), 409, 'job_not_waiting')
  const waiting = await waitForJob(call, id, ['input_required'])
  assert.match(waiting.question.prompt, /[가-힣]/)
  expectError(await post(call, jobPath(id, '/input'), { answer: 'invalid' }), 400, 'invalid_input')
  assert.equal((await call(jobPath(id))).body.status, 'input_required')
  const answer = await post(call, jobPath(id, '/input'), { answer: true })
  assert.equal(answer.status, 202)
  assert.equal(answer.body.status, 'working')
  assert.equal(answer.body.question, undefined)
  const complete = await waitForJob(call, id, ['completed'])
  assert.equal(complete.progress.percent, 100)
  assert.equal(complete.artifacts.length, 1)
  assert.equal(complete.artifacts[0].kind, 'text')
  assert.match(await readFile(complete.artifacts[0].path, 'utf8'), /[가-힣]/)
  assert.equal((await stat(complete.artifacts[0].path)).size, complete.artifacts[0].bytes)
  const result = await call(jobPath(id, '/result'))
  assert.equal(result.status, 200)
  assert.deepEqual(result.body, { artifacts: complete.artifacts })
  expectError(await post(call, jobPath(id, '/cancel')), 409, 'job_already_finished')
  assert.deepEqual((await call(`/v1/jobs?projectId=${project.id}&status=completed`)).body, [complete])
  assert.deepEqual((await call(`/v1/jobs?projectId=${project.id}&status=failed`)).body, [])
  await engine.stop()
  const restart = await startEngine({ dataDirectory: directory, engineVersion: '0.1.0' })
  try {
    const info = JSON.parse(await readFile(file, 'utf8'))
    assert.deepEqual((await makeClient(info)(jobPath(id, '/result'))).body, result.body)
  } finally {
    await restart.stop()
  }
})

test('작업 계약의 유효하지 않은 입력, 미등록 처리기, 없는 작업', async (t) => {
  const { call } = await fixture(t)
  const project = await createProject(call)
  expectError(await startJob(call, project.id, 'selftest', { ask: 'yes' }), 400, 'invalid_input')
  expectError(await startJob(call, project.id, 'unknown'), 400, 'invalid_input')
  expectError(await startJob(call, project.id, 'render'), 400, 'job_type_unavailable')
  expectError(await startJob(call, '00000000000000000000000000', 'selftest'), 404, 'not_found')
  expectError(await call('/v1/jobs?projectId=invalid'), 400, 'invalid_input')
  expectError(await call('/v1/jobs?status=done'), 400, 'invalid_input')
  expectError(await call('/v1/jobs/invalid'), 400, 'invalid_input')
  const absent = '00000000000000000000000000'
  for (const suffix of ['', '/result']) expectError(await call(jobPath(absent, suffix)), 404, 'not_found')
  expectError(await post(call, jobPath(absent, '/cancel')), 404, 'not_found')
  expectError(await post(call, jobPath(absent, '/input'), { answer: true }), 404, 'not_found')
})

const handler = (type, lane, run) => ({ type, lane, inputSchema: { type: 'object' }, run })
const nothing = { artifacts: [] }

test('각 차선은 FIFO로 하나씩 실행하고 다른 차선은 동시에 실행한다', async (t) => {
  const seen = []
  const gates = new Map()
  const run = (ctx) => new Promise((resolve) => {
    seen.push(ctx.input.name)
    const finish = () => resolve(nothing)
    gates.set(ctx.input.name, finish)
    ctx.signal.addEventListener('abort', finish, { once: true })
  })
  const { call } = await fixture(t, { handlers: [
    handler('analyze', 'analysis', run), handler('render', 'render', run), handler('compose', 'ai', run),
  ] })
  const project = await createProject(call)
  const a = await startJob(call, project.id, 'analyze', { name: 'a' })
  const b = await startJob(call, project.id, 'analyze', { name: 'b' })
  const c = await startJob(call, project.id, 'analyze', { name: 'c' })
  const r = await startJob(call, project.id, 'render', { name: 'r' })
  const i = await startJob(call, project.id, 'compose', { name: 'i' })
  for (const name of ['a', 'r', 'i']) {
    for (let attempt = 0; attempt < 100 && !gates.has(name); attempt++) await delay(2)
    assert.ok(gates.has(name), name)
  }
  assert.deepEqual(seen, ['a', 'r', 'i'])
  assert.equal((await post(call, jobPath(b.body.id, '/cancel'))).status, 202)
  assert.equal((await waitForJob(call, b.body.id, ['cancelled'])).status, 'cancelled')
  gates.get('a')()
  await waitForJob(call, a.body.id, ['completed'])
  for (let attempt = 0; attempt < 100 && !gates.has('c'); attempt++) await delay(2)
  assert.deepEqual(seen, ['a', 'r', 'i', 'c'])
  for (const name of ['c', 'r', 'i']) gates.get(name)()
  await Promise.all([c, r, i].map(({ body }) => waitForJob(call, body.id, ['completed'])))
})

test('입력 대기 중 실행 제한을 멈추고 독립적인 대기 제한을 적용한다', async (t) => {
  const { call } = await fixture(t, {
    timing: { workingMs: { analyze: 140, compose: 30 }, inputMs: 550 },
    handlers: [
      handler('analyze', 'analysis', async (ctx) => {
        await ctx.ask({ prompt: '계속할까요?', schema: { type: 'boolean' } })
        return nothing
      }),
      handler('compose', 'ai', async (ctx) => {
        await delay(200, undefined, { signal: ctx.signal })
        return nothing
      }),
    ],
  })
  const project = await createProject(call)
  const first = (await startJob(call, project.id, 'analyze')).body.id
  await waitForJob(call, first, ['input_required'])
  await delay(210)
  assert.equal((await call(jobPath(first))).body.status, 'input_required')
  assert.equal((await post(call, jobPath(first, '/input'), { answer: true })).status, 202)
  await waitForJob(call, first, ['completed'])
  const waiting = (await startJob(call, project.id, 'analyze')).body.id
  const running = (await startJob(call, project.id, 'compose')).body.id
  const expiredWhileRunning = await waitForJob(call, running, ['failed'])
  const expiredWhileWaiting = await waitForJob(call, waiting, ['failed'])
  assert.equal(expiredWhileRunning.error.code, 'job_timeout')
  assert.equal(expiredWhileWaiting.error.code, 'job_timeout')
  assert.equal(expiredWhileWaiting.question, undefined)
})

test('입력 대기 중 취소하고 자체 점검의 실행 제한을 적용한다', async (t) => {
  const { workingLimits } = require('../src/main/engine/queue.ts')
  assert.equal(workingLimits.selftest, 60_000)
  const { call } = await fixture(t, {
    timing: { workingMs: { selftest: 40 } },
    handlers: [handler('analyze', 'analysis', async (ctx) => {
      await ctx.ask({ prompt: '계속할까요?', schema: { type: 'boolean' } })
      return nothing
    })],
  })
  const project = await createProject(call)
  const waiting = (await startJob(call, project.id, 'analyze')).body.id
  const selftest = (await startJob(call, project.id, 'selftest')).body.id
  await waitForJob(call, waiting, ['input_required'])
  assert.equal((await post(call, jobPath(waiting, '/cancel'))).status, 202)
  const cancelled = await waitForJob(call, waiting, ['cancelled'])
  assert.equal(cancelled.question, undefined)
  const timedOut = await waitForJob(call, selftest, ['failed'])
  assert.equal(timedOut.error.code, 'job_timeout')
})

test('5초 뒤 등록된 하위 프로세스 전체를 강제 종료한다', async (t) => {
  const children = []
  let started
  const ready = new Promise((resolve) => { started = resolve })
  const { call } = await fixture(t, {
    handlers: [handler('render', 'render', async (ctx) => {
      for (let index = 0; index < 2; index++) {
        const child = spawn(process.execPath, ['-e', 'setInterval(() => {}, 1000)'], { stdio: 'ignore' })
        children.push(once(child, 'exit'))
        ctx.trackChild(child)
      }
      started()
      await new Promise(() => {})
      return nothing
    })],
  })
  const project = await createProject(call)
  const { id } = (await startJob(call, project.id, 'render')).body
  await ready
  const begin = performance.now()
  assert.equal((await post(call, jobPath(id, '/cancel'))).status, 202)
  await waitForJob(call, id, ['cancelled'], 6500)
  assert.ok(performance.now() - begin >= 4900)
  for (const exit of children) {
    const [code, signal] = await exit
    assert.equal(code, null)
    assert.ok(signal === 'SIGKILL' || (process.platform === 'win32' && signal === 'SIGTERM'))
  }
})

test('별도 스레드에서 CPU 렌더 작업 중 모든 API 경로가 200ms 안에 응답한다', { timeout: 4000 }, async (t) => {
  let renderStarted
  let renderFinished
  let rendering = false
  const active = new Promise((resolve) => { renderStarted = resolve })
  const { call } = await fixture(t, {
    handlers: [
      handler('render', 'render', async (ctx) => {
        const flag = new Int32Array(new SharedArrayBuffer(4))
        const thread = new Worker(`
          const { parentPort, workerData } = require('node:worker_threads')
          parentPort.postMessage('working')
          let count = 0
          while (Atomics.load(workerData, 0) === 0) count++
          parentPort.postMessage(count)
        `, { eval: true, workerData: flag })
        const done = once(thread, 'exit')
        renderFinished = () => Atomics.store(flag, 0, 1)
        ctx.signal.addEventListener('abort', renderFinished, { once: true })
        await once(thread, 'message')
        rendering = true
        renderStarted()
        await done
        rendering = false
        return nothing
      }),
      handler('analyze', 'analysis', async (ctx) => {
        await ctx.ask({ prompt: '계속할까요?', schema: { type: 'boolean' } })
        return nothing
      }),
    ],
  })
  const project = await createProject(call)
  const render = (await startJob(call, project.id, 'render')).body.id
  await active
  const measurements = []
  const measure = async (label, expected, action) => {
    assert.ok(rendering)
    const start = performance.now()
    const response = await action()
    const milliseconds = performance.now() - start
    assert.ok(rendering)
    assert.equal(response.status, expected)
    assert.ok(milliseconds < 200, `${label}: ${milliseconds.toFixed(2)}ms`)
    measurements.push(`${label}=${milliseconds.toFixed(2)}ms`)
    return response.body
  }
  await measure('GET /v1/health', 200, () => call('/v1/health'))
  await measure('GET /v1/projects', 200, () => call('/v1/projects'))
  await measure('POST /v1/projects', 201, () => post(call, '/v1/projects', { kind: 'cardnews' }))
  await measure('GET /v1/projects/{id}', 200, () => call(`/v1/projects/${project.id}`))
  await measure('GET /v1/jobs', 200, () => call('/v1/jobs'))
  const input = await measure('POST /v1/jobs', 202, () => startJob(call, project.id, 'analyze'))
  await waitForJob(call, input.id, ['input_required'])
  await measure('GET /v1/jobs/{id}', 200, () => call(jobPath(input.id)))
  await measure('POST /v1/jobs/{id}/input', 202, () => post(call, jobPath(input.id, '/input'), { answer: true }))
  await waitForJob(call, input.id, ['completed'])
  await measure('GET /v1/jobs/{id}/result', 200, () => call(jobPath(input.id, '/result')))
  const queued = (await startJob(call, project.id, 'render')).body.id
  await measure('POST /v1/jobs/{id}/cancel', 202, () => post(call, jobPath(queued, '/cancel')))
  t.diagnostic(measurements.join(', '))
  renderFinished()
  await waitForJob(call, render, ['completed'])
})

test('화면 IPC와 HTTP가 상태 코드와 응답 본문을 공유한다', async (t) => {
  const { call, engine } = await fixture(t)
  const { invokeEngineRoute } = require('../src/main/engine/transport.ts')
  const project = await createProject(call)
  for (const [method, path, json] of [
    ['GET', '/v1/health'], ['GET', '/v1/projects'], ['GET', `/v1/projects/${project.id}`],
    ['POST', '/v1/projects', { kind: 'invalid' }],
    ['POST', '/v1/jobs', { projectId: project.id, type: 'render', input: {} }],
    ['GET', '/v1/jobs/00000000000000000000000000/result'],
  ]) {
    const http = await call(path, { method, json })
    const ipc = await invokeEngineRoute(engine.route, method, path, json)
    assert.deepEqual(ipc, { status: http.status, body: http.body })
  }
  const oversized = { kind: 'reel', title: 'x'.repeat(1024 * 1024) }
  const path = '/v1/projects'
  const http = await call(path, {
    method: 'POST', headers: { 'Content-Length': String(Buffer.byteLength(JSON.stringify(oversized))) },
  })
  const ipc = await invokeEngineRoute(engine.route, 'POST', path, oversized)
  expectError(http, 413, 'body_too_large')
  assert.deepEqual(ipc, { status: http.status, body: http.body })
})

test('작업 변경 푸시는 250ms 간격을 지키고 종결 상태를 전달한다', async () => {
  const { JobUpdates } = require('../src/main/engine/job-updates.ts')
  const updates = new JobUpdates()
  try {
    const observed = []
    const read = new Promise((resolve) => {
      updates.subscribe((job) => {
        observed.push({ job, at: performance.now() })
        if (observed.length === 2) resolve()
      })
    })
    updates.publish({ id: 'job', status: 'working' })
    updates.publish({ id: 'job', status: 'working' })
    updates.publish({ id: 'job', status: 'completed' })
    await Promise.race([read, delay(1000).then(() => assert.fail('종결 알림이 없습니다.'))])
    assert.deepEqual(observed.map(({ job }) => job.status), ['working', 'completed'])
    assert.ok(observed[1].at - observed[0].at >= 249)
  } finally {
    updates.close()
  }
})
