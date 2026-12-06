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
