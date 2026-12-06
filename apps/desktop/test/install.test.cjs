const { test } = require('node:test')
const assert = require('node:assert/strict')
const { createHash } = require('node:crypto')
const { createServer } = require('node:http')
const { mkdtemp, mkdir, writeFile, readFile, rm, stat, realpath } = require('node:fs/promises')
const { homedir, tmpdir } = require('node:os')
const { join } = require('node:path')
const { setTimeout: delay } = require('node:timers/promises')
const { downloadModel } = require('../src/main/engine/install/download.ts')
const { fallbackPath, selectStorage, writeTest } = require('../src/main/engine/install/storage.ts')
const free = async () => 3e9
const signal = () => AbortSignal.timeout(7000)

async function fixture(t, serverHandler) {
  const directory = await mkdtemp(join(tmpdir(), 'shortcut-download-'))
  const server = createServer(serverHandler)
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve))
  t.after(async () => { server.closeAllConnections(); server.close(); await rm(directory, { recursive: true, force: true }) })
  const data = Buffer.from('시험용 모델 자리입니다. 실제 가중치는 없습니다.'.repeat(1000))
  const sha256 = createHash('sha256').update(data).digest('hex')
  return { directory, path: join(directory, 'model.bin'), item: { bytes: data.length, sha256, url: `http://127.0.0.1:${server.address().port}/model.bin` }, data }
}

test('중단된 파일을 Range로 이어받아 해시를 확인한 뒤 교체한다', async (t) => {
  const requests = []
  const controller = new AbortController()
  let example
  example = await fixture(t, (req, res) => {
    requests.push(req.headers.range)
    if (req.headers.range) {
      const offset = Number(req.headers.range.match(/\d+/u)[0])
      res.writeHead(206, { 'Content-Range': `bytes ${offset}-${example.data.length - 1}/${example.data.length}` })
      res.end(example.data.subarray(offset))
    } else {
      res.write(example.data.subarray(0, 8000))
      void delay(800).then(() => res.end(example.data.subarray(8000)))
    }
  })
  await assert.rejects(downloadModel(example.item, example.path, controller.signal, (bytes) => {
    if (bytes && !controller.signal.aborted) setTimeout(() => controller.abort(), 100)
  }, free), /abort/i)
  const partial = await stat(example.path + '.part')
  assert.ok(partial.size > 0 && partial.size < example.data.length)
  await downloadModel(example.item, example.path, signal(), () => {}, free)
  assert.equal(requests[1], `bytes=${partial.size}-`)
  assert.deepEqual(await readFile(example.path), example.data)
  await assert.rejects(stat(example.path + '.part'), { code: 'ENOENT' })
})

test('모델 해시 불일치와 남은 공간 부족을 별도로 보고한다', async (t) => {
  let requestCount = 0, example
  example = await fixture(t, (_, res) => { requestCount++; res.end(example.data) })
  await assert.rejects(downloadModel(example.item, example.path, signal(), () => {}, async () => 0), { code: 'space' })
  assert.equal(requestCount, 0)
  await assert.rejects(downloadModel({ ...example.item, sha256: '0'.repeat(64) }, example.path, signal(), () => {}, free), { code: 'hash' })
  await assert.rejects(stat(example.path + '.part'), { code: 'ENOENT' })
  await assert.rejects(stat(example.path), { code: 'ENOENT' })
})

test('한글 HOME을 대체 경로로 옮기며 쓰기가 막히면 명시한 영문 폴더만 사용한다', async (t) => {
  const root = await mkdtemp(join(tmpdir(), 'shortcut-home-'))
  t.after(() => rm(root, { recursive: true, force: true }))
  const profile = join(root, '한글 사용자', 'short-cut')
  const previous = process.env.HOME
  process.env.HOME = join(root, '한글 사용자')
  try {
    await mkdir(homedir())
    const fallback = fallbackPath(profile, 'darwin', root)
    assert.match(fallback, /ShortCut\/[a-f0-9]{24}$/u)
    assert.equal(await selectStorage(profile, undefined, fallback), join(await realpath(root), fallback.slice(root.length + 1)))
    const blocked = join(root, 'not-directory')
    await writeFile(blocked, '막힌 위치')
    assert.equal(await selectStorage(profile, undefined, blocked), undefined)
    const picked = join(root, 'chosen')
    assert.equal(await selectStorage(profile, picked, blocked), await writeTest(picked))
    assert.equal(await writeTest(profile), undefined)
  } finally {
    if (previous === undefined) delete process.env.HOME
    else process.env.HOME = previous
  }
})
