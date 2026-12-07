import assert from 'node:assert/strict'
import { once } from 'node:events'
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { createServer } from 'node:http'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import test from 'node:test'
import { connect } from './client.mjs'

const token = 'engine-token-for-testing'
const health = { apiVersion: 'v1', engineVersion: '0.1.0', runtime: {
  tools: { ffmpeg: 'ready', whisper: 'ready' }, models: { whisperMedium: 'ready', whisperSmall: 'missing' },
} }

async function fixture(t) {
  const folder = await mkdtemp(join(tmpdir(), 'shortcut-mcp-'))
  t.after(() => rm(folder, { recursive: true, force: true }))
  return join(folder, 'engine.json')
}

test('앱이 꺼져 있으면 실제 자식으로 배경 실행한 뒤 엔진에 연결한다', { skip: process.platform === 'win32' }, async (t) => {
  const file = await fixture(t)
  const executable = file + '-fake-app'
  const fake = createServer((req, res) => {
    if (req.headers.authorization !== `Bearer ${token}`) return res.writeHead(401).end()
    res.end(JSON.stringify(req.url === '/v1/catalog' ? { scenes: [
      { id: 'title.hook', name: '제목', category: '제목', uses: ['hook'] },
      { id: 'cta.follow', name: '팔로우', category: 'CTA', uses: ['cta'] },
    ] } : health))
  })
  fake.listen(0, '127.0.0.1')
  await once(fake, 'listening')
  t.after(() => fake.close())
  const info = JSON.stringify({ schemaVersion: 1, port: fake.address().port, token })
  await writeFile(executable, `#!/bin/sh
[ "$1" = "--background" ] || exit 1
umask 077
printf '%s' '${info}' > "$SHORTCUT_ENGINE_FILE"
`, { mode: 0o700 })
  const client = await connect(t, { SHORTCUT_ENGINE_FILE: file, SHORTCUT_APP_EXECUTABLE: executable })
  const status = await client.callTool({ name: 'shortcut_status', arguments: {} })
  assert.match(status.content[0].text, /더 정확한 받아쓰기는 준비 완료/u)
  assert.equal(JSON.parse(await readFile(file, 'utf8')).port, fake.address().port)
  assert.ok(!JSON.stringify(status).includes(token))
  const { tools } = await client.listTools()
  assert.ok(['scenes_list', 'shortcut_status'].every((name) => tools.some((tool) => tool.name === name)))
  const list = await client.callTool({ name: 'scenes_list', arguments: { use: 'hook' } })
  assert.deepEqual(list.structuredContent.scenes.map(({ id }) => id), ['title.hook'])
})

test('엔진 API 버전이 다르면 모든 도구에서 맞는 업데이트를 안내한다', async (t) => {
  const file = await fixture(t)
  let apiVersion = 'v2'
  const fake = createServer((req, res) => {
    res.end(JSON.stringify({ ...health, apiVersion }))
  })
  fake.listen(0, '127.0.0.1')
  await once(fake, 'listening')
  t.after(() => fake.close())
  await writeFile(file, JSON.stringify({ schemaVersion: 1, port: fake.address().port, token }), { mode: 0o600 })
  const client = await connect(t, { SHORTCUT_ENGINE_FILE: file })
  for (const name of ['shortcut_status', 'scenes_list']) {
    const result = await client.callTool({ name, arguments: {} })
    assert.equal(result.isError, true)
    assert.match(result.content[0].text, /확장을 업데이트/u)
  }
  apiVersion = 'v0'
  const result = await client.callTool({ name: 'shortcut_status', arguments: {} })
  assert.match(result.content[0].text, /앱을 업데이트/u)
})

test('stdio는 2026-07-28 규격을 협상하고 도구를 실행한다', async (t) => {
  const file = await fixture(t)
  const client = await connect(t, { SHORTCUT_ENGINE_FILE: file, SHORTCUT_APP_EXECUTABLE: file }, { pin: '2026-07-28' })
  assert.equal((await client.listTools()).tools.length, 17)
  const result = await client.callTool({ name: 'shortcut_status', arguments: {} })
  assert.match(result.content[0].text, /앱을 먼저 설치/u)
})
