const assert = require('node:assert/strict')
const { createServer } = require('node:http')
const { mkdtemp, readFile, rm, writeFile } = require('node:fs/promises')
const { tmpdir } = require('node:os')
const { join } = require('node:path')
const { test } = require('node:test')
const { apiProvider, cliProvider } = require('../src/main/engine/compose/providers.ts')
const { composeCredentials } = require('../src/main/engine/compose/credentials.ts')
const { canReleaseCli } = require('../src/main/engine/compose/release-gate.ts')

const input = { system: 'Provide JSON', user: '합성 대본', tier: 'fast', maxOutputTokens: 8_000 }

test('두 CLI는 빈 임시 폴더에서 보호 옵션과 stdin을 사용한다', { skip: process.platform === 'win32' }, async (t) => {
  const dir = await mkdtemp(join(tmpdir(), 'shortcut-fake-ai-'))
  t.after(() => rm(dir, { recursive: true, force: true }))
  for (const binary of ['claude', 'codex']) {
    await writeFile(join(dir, binary), `#!${process.execPath}
const fs = require('node:fs')
const args = process.argv.slice(2)
const claude = ${binary === 'claude'}
if (args[0] === '--version') { console.log('1.2.3'); process.exit(0) }
if (args[0] === 'auth' || args[0] === 'login') { console.log('{"loggedIn":true}'); process.exit(0) }
const stdin = fs.readFileSync(0, 'utf8')
if (fs.readdirSync(process.cwd()).length || args.join(' ').includes('합성 대본') ||
  !stdin.includes('합성 대본') || process.env.OPENAI_API_KEY || process.env.CODEX_HOME ||
  (claude ? !args.includes('--tools') || args[args.indexOf('--tools')+1] !== '' || !args.includes('--strict-mcp-config') : 
    !args.includes('read-only') || !args.includes('never') || !args.includes('shell_tool') || args.at(-1) !== '-')) process.exit(3)
if (claude) console.log(JSON.stringify({result:'{}',usage:{input_tokens:3,output_tokens:2}}))
else {
 console.log(JSON.stringify({type:'item.completed',item:{type:'agent_message',text:'{}'}}))
 console.log(JSON.stringify({type:'turn.completed',usage:{input_tokens:3,output_tokens:2}}))
}
`, { mode: 0o700 })
    let registered = 0
    const provider = cliProvider(`${binary}-cli`, () => 'fixture-fast', true, {
      PATH: dir, OPENAI_API_KEY: 'unused secret', CODEX_HOME: '/unused', HOME: dir,
    })
    assert.deepEqual(await provider.detect(), { available: true, version: '1.2.3' })
    const ctx = { signal: t.signal, trackChild: () => { registered++; return () => registered-- } }
    assert.deepEqual(await provider.complete(input, ctx), { text: '{}', usage: { input: 3, output: 2 } })
    assert.equal(registered, 0)
  }
  const disabled = cliProvider('claude-cli', () => 'fixture-fast', false, { PATH: dir })
  assert.equal((await disabled.detect()).available, false)
})

test('두 API는 모델과 토큰을 설정하고 오류에서 서버 원문과 키를 숨긴다', async (t) => {
  const requests = []
  const server = createServer(async (req, res) => {
    const request = JSON.parse(Buffer.concat(await Array.fromAsync(req)).toString())
    requests.push(request)
    res.setHeader('Content-Type', 'application/json')
    if (req.url === '/error') {
      res.writeHead(401).end(JSON.stringify({ key: req.headers['x-api-key'] }))
      return
    }
    if (req.url === '/anthropic') {
      assert.equal(req.headers['x-api-key'], 'fixture-secret')
      res.end(JSON.stringify({ content: [{ type: 'text', text: '{}' }], usage: { input_tokens: 5, output_tokens: 2 } }))
    } else {
      assert.equal(req.headers.authorization, 'Bearer fixture-secret')
      res.end(JSON.stringify({ status: 'completed', output: [{ type: 'message', content: [{ type: 'output_text', text: '{}' }] }],
        usage: { input_tokens: 5, output_tokens: 2 } }))
    }
  })
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve))
  t.after(() => server.close())
  const endpoint = `http://127.0.0.1:${server.address().port}`
  const credentials = { get: async () => 'fixture-secret' }
  const ctx = { signal: t.signal, trackChild: () => () => {} }
  for (const entry of ['anthropic', 'openai']) {
    const p = apiProvider(`${entry}-api`, () => 'fixture-fast', credentials, `${endpoint}/${entry}`)
    assert.equal((await p.detect()).available, true)
    assert.deepEqual(await p.complete({ ...input, maxOutputTokens: 90_000 }, ctx), { text: '{}', usage: { input: 5, output: 2 } })
  }
  assert.equal(requests[0].max_tokens, 8_000)
  assert.deepEqual(requests[0].messages, [{ role: 'user', content: input.user }])
  assert.deepEqual(requests[1], { model: 'fixture-fast', instructions: input.system, input: input.user, store: false, max_output_tokens: 8_000 })
  const p = apiProvider('anthropic-api', () => 'fixture-fast', credentials, `${endpoint}/error`)
  await assert.rejects(p.complete(input, ctx), (error) => error.code === 'authentication' && !error.message.includes('fixture-secret'))
})

test('키 파일에는 암호문만 쓰고 출시 게이트는 양쪽 확인과 빌드 설정을 모두 요구한다', async (t) => {
  const dir = await mkdtemp(join(tmpdir(), 'shortcut-keys-'))
  t.after(() => rm(dir, { recursive: true, force: true }))
  const file = join(dir, 'keys.json'), temp = file + '.tmp'
  const flip = (bytes) => Buffer.from(bytes.map((byte) => byte ^ 77))
  const keys = composeCredentials({ file, temp }, { usable: () => true,
    encrypt: (key) => flip(Buffer.from(key)), decrypt: (bytes) => flip(bytes).toString() })
  await keys.set('openai-api', 'sample-token-private')
  assert.doesNotMatch(await readFile(file, 'utf8'), /sample-token-private/)
  assert.equal(await keys.get('openai-api'), 'sample-token-private')
  assert.equal(await keys.masked('openai-api'), 'samp…vate')
  await keys.set('openai-api')
  assert.equal(await keys.get('openai-api'), undefined)
  const anthropic = '| Anthropic | 2026-12-01 | 확인 | https://example.test/a |'
  const openai = '| OpenAI | 2026-12-01 | 확인 | https://example.test/o |'
  assert.equal(canReleaseCli(false, anthropic + '\n' + openai), false)
  assert.equal(canReleaseCli(true, anthropic), false)
  assert.equal(canReleaseCli(true, anthropic + '\n' + openai), true)
})
