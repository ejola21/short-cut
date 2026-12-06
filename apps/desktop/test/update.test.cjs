const { test } = require('node:test')
const assert = require('node:assert/strict')
const { mkdtemp, readFile, rm, writeFile } = require('node:fs/promises')
const { tmpdir } = require('node:os')
const { join } = require('node:path')
const { feedUrl, rollout } = require('../../../tools/release/updates.cjs')

test('업데이트 서버는 HTTPS를 사용하고 로컬 개발 검증만 루프백 HTTP를 허용한다', () => {
  assert.equal(feedUrl(undefined, true), undefined)
  assert.equal(feedUrl('https://example.test/update', true), 'https://example.test/update/')
  assert.equal(feedUrl('http://127.0.0.1:3200/', false), 'http://127.0.0.1:3200/')
  assert.throws(() => feedUrl('http://127.0.0.1:3200/', true), /HTTPS/u)
  assert.throws(() => feedUrl('http://example.test/', false), /HTTPS/u)
})

test('맥과 윈도우 업데이트 메타데이터에서 단계 배포 값만 바꾸고 모델은 건드리지 않는다', async (t) => {
  const directory = await mkdtemp(join(tmpdir(), 'shortcut-update-test-'))
  t.after(() => rm(directory, { recursive: true, force: true }))
  const initial = 'version: 0.1.1\nsha512: recorded-checksum\n'
  for (const name of ['latest.yml', 'latest-mac.yml']) await writeFile(join(directory, name), initial)
  await writeFile(join(directory, 'ggml-medium.bin'), '같은 가중치')
  assert.deepEqual(rollout(directory, 10).sort(), ['latest-mac.yml', 'latest.yml'])
  assert.equal(await readFile(join(directory, 'latest-mac.yml'), 'utf8'), initial + 'stagingPercentage: 10\n')
  rollout(directory, 0)
  assert.equal(await readFile(join(directory, 'latest.yml'), 'utf8'), initial + 'stagingPercentage: 0\n')
  assert.equal(await readFile(join(directory, 'ggml-medium.bin'), 'utf8'), '같은 가중치')
  assert.throws(() => rollout(directory, 101), /0~100/u)
})
