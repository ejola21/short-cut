const assert = require('node:assert/strict')
const { mkdtemp, rm, writeFile } = require('node:fs/promises')
const { tmpdir } = require('node:os')
const { join, resolve } = require('node:path')
const { test } = require('node:test')
const { once } = require('node:events')
const { PythonSupervisor } = require('../src/main/engine/python-worker.ts')
const { resolvePython } = require('../src/main/engine/paths.ts')

async function fake(t) {
  const dir = await mkdtemp(join(tmpdir(), 'shortcut-worker-'))
  const script = join(dir, 'worker.cjs')
  await writeFile(script, `
    const { createInterface } = require('node:readline')
    const input = createInterface({ input: process.stdin })
    const send = value => process.stdout.write(JSON.stringify({jsonrpc: '2.0', ...value}) + '\\n')
    input.on('line', line => {
      const { id, method, params } = JSON.parse(line)
      if (method === 'crash') process.exit(7)
      if (method === 'shutdown') {
        send({id, result: null})
        input.close()
        process.stdin.destroy()
        return
      }
      if (method === 'work') {
        send({method:'progress', params:{requestId:id, stage:'check', percent:42}})
      }
      setTimeout(() => send({id, result: { pid:process.pid, utf8:process.env.PYTHONUTF8, method }}), params?.delay ?? 0)
    })
  `)
  const worker = new PythonSupervisor({ executable: process.execPath, args: [script] }, { idleMs: 40 })
  t.after(async () => {
    await worker.stop()
    await rm(dir, { recursive: true, force: true })
  })
  return worker
}

test('개발 Python 3.12 워커에서 ping 왕복', async (t) => {
  const command = await resolvePython({ devEngineDirectory: resolve(__dirname, '../../../engine-py') })
  if (!command) return t.skip('Python 3.12 개발 가상 환경이 없습니다.')
  const worker = new PythonSupervisor(command)
  t.after(() => worker.stop())
  const result = await worker.request('ping')
  assert.equal(result.pong, true)
  assert.match(result.python, /^3\.12\./)
})

test('Python 요청 ID와 진행률을 연결하고 종료된 요청에서 자식 등록을 해제한다', async (t) => {
  const worker = await fake(t)
  const progress = []
  let registered = 0
  const client = worker.forJob({
    signal: new AbortController().signal,
    progress: (...args) => progress.push(args),
    trackChild: () => { registered++; return () => { registered-- } },
  })
  const [one, two] = await Promise.all([client.request('work', { delay: 20 }), worker.request('ping')])
  assert.deepEqual(progress.map((item) => item.slice(0, 2)), [['check', 42]])
  assert.equal(registered, 0)
  assert.equal(one.utf8, '1')
  assert.equal(one.method, 'work')
  assert.equal(two.method, 'ping')
  assert.equal(one.pid, two.pid)
})

test('Python이 비정상 종료되면 대기 요청을 실패시키고 다음 요청에서 다시 띄운다', async (t) => {
  const worker = await fake(t)
  const before = await worker.request('ping')
  const failures = await Promise.allSettled([worker.request('work', { delay: 500 }), worker.request('crash')])
  for (const failure of failures) {
    assert.equal(failure.status, 'rejected')
    assert.equal(failure.reason.code, 'worker_crashed')
    assert.equal(failure.reason.retryable, true)
  }
  assert.notEqual((await worker.request('ping')).pid, before.pid)
})

test('Python 워커는 유휴 상태에서 종료되고 다시 요청하면 재시작한다', async (t) => {
  const worker = await fake(t)
  let closed
  const client = worker.forJob({
    signal: new AbortController().signal,
    progress: () => {},
    trackChild: (child) => { closed = once(child, 'close'); return () => {} },
  })
  const before = await client.request('ping')
  assert.deepEqual(await closed, [0, null])
  assert.notEqual((await worker.request('ping')).pid, before.pid)
})

test('Python 실행 파일이 없으면 runtime_missing을 반환한다', async () => {
  const worker = new PythonSupervisor()
  await assert.rejects(worker.request('ping'), { code: 'runtime_missing' })
  await worker.stop()
})
