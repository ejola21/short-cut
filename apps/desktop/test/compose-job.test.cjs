const { test } = require('node:test')
const assert = require('node:assert/strict')
const { mkdtemp, mkdir, readFile, rm, writeFile } = require('node:fs/promises')
const { join, resolve } = require('node:path')
const { tmpdir } = require('node:os')
const { startEngine } = require('../src/main/engine/service.ts')
const sceneDirectory = resolve(__dirname, '../../../packages/scenes/dist')
const catalog = require('../../../packages/scenes/dist/catalog.json')
const template = require('../../../packages/scenes/card/templates/tpl.today-expression.json')
const provider = (id, complete, detect = async () => ({ available: true })) => ({ id, complete, detect })
const valid = () => ({ text: JSON.stringify(template), usage: { input: 7, output: 5 } })

async function fixture(t, providers = []) {
  const dataDirectory = await mkdtemp(join(tmpdir(), 'compose-test-'))
  const engine = await startEngine({
    dataDirectory, engineVersion: '0.0.0', nativeEnvironment: {},
    rendering: { catalog, sceneDirectory },
    composition: { providers, priority: ['claude-cli', 'codex-cli'], model: () => 'fixture-model' },
  })
  t.after(async () => { await engine.stop(); await rm(dataDirectory, { recursive: true, force: true }) })
  const { port, token } = JSON.parse(await readFile(join(dataDirectory, 'engine.json'), 'utf8'))
  const base = `http://127.0.0.1:${port}/v1/`
  async function request(path, body) {
    const response = await fetch(base + path, { method: body ? 'POST' : 'GET',
      headers: { Authorization: `Bearer ${token}` }, body: body && JSON.stringify(body) })
    return { status: response.status, body: await response.json() }
  }
  const { body: project } = await request('projects', { kind: 'cardnews' })
  const start = (input) => request('jobs', { projectId: project.id, type: 'compose', input })
  async function wait(id) {
    for (let i = 0; i < 150; i++) {
      const { body: current } = await request(`jobs/${id}`)
      if (current.status !== 'working') return current
      await new Promise((resolve) => setTimeout(resolve, 20))
    }
    throw new Error('구성 시험 시간 초과')
  }
  async function run(extra = {}) {
    const response = await start({ target: 'cardnews', brief: { topic: '내부 시험 문구' }, ...extra })
    assert.equal(response.status, 202)
    const job = await wait(response.body.id)
    assert.equal(job.status, 'completed', JSON.stringify(job.error))
    const { body: result } = await request(`jobs/${job.id}/result`)
    const logfile = await readFile(result.artifacts[0].path, 'utf8')
    assert.doesNotMatch(logfile, /내부 시험 문구|private-key|PRIVATE_PATH/u)
    assert.deepEqual(result.warnings, job.warnings ?? [])
    const snapshot = join(dataDirectory, 'projects', project.id, result.deckId ? 'decks' : 'plans')
    const reference = result.deckId ?? result.planId
    assert.equal((await readFile(join(snapshot, 'latest'), 'utf8')).trim(), reference)
    return { result, log: JSON.parse(logfile), saved: JSON.parse(await readFile(join(snapshot, reference + '.json'), 'utf8')) }
  }
  return { run, start, dataDirectory, project, request, wait }
}

test('구성 입력에서 대본, 주제와 올바른 공급자 이름을 검사한다', async (t) => {
  const { start } = await fixture(t)
  for (const input of [{ target: 'reel' }, { target: 'cardnews' }, { target: 'cardnews', provider: 'other' }]) {
    assert.equal((await start(input)).body.error.code, 'invalid_input')
  }
})

test('자동 선택은 미로그인 공급자를 건너뛰고 같은 공급자에 JSON 오류를 한 번 다시 묻는다', async (t) => {
  const requests = []
  const fake = provider('codex-cli', async ({ user }) => {
    requests.push(user)
    return requests.length === 1 ? { text: 'PRIVATE_PATH 깨진 응답' } : valid()
  })
  const { run } = await fixture(t, [provider('claude-cli', () => assert.fail(), async () => ({ available: false })), fake])
  const { result, log } = await run()
  assert.equal(log.provider, 'codex-cli')
  assert.equal(log.attempts, 2)
  assert.deepEqual(log.usage, { input: 7, output: 5 })
  assert.equal(log.fallback, false)
  assert.match(requests[1], /완전한 JSON/u)
  assert.doesNotMatch(requests[1], /PRIVATE_PATH/u)
  const next = await run({ provider: 'rules' })
  assert.notEqual(next.result.deckId, result.deckId)
  assert.equal(next.log.attempts, 0)
  assert.equal(next.log.fallback, false)
})

test('네트워크와 스키마가 연달아 실패하면 기록을 정제하고 규칙 덱을 저장한다', async (t) => {
  const requests = []
  const { run } = await fixture(t, [provider('codex-cli', async ({ user }) => {
    requests.push(user)
    if (requests.length === 1) throw Error('private-key')
    return { text: '{"kind":"invalid"}' }
  })])
  const { result, log } = await run({ provider: 'codex-cli' })
  assert.equal(log.attempts, 2)
  assert.equal(log.fallback, true)
  assert.equal(result.warnings.some((warning) => warning.includes('규칙으로 구성')), true)
  assert.match(requests[1], /이전 응답/u)
  assert.doesNotMatch(requests[1], /private-key/u)
})

test('스키마 오류는 다시 요청하고 규칙 위반만으로는 다시 묻지 않는다', async (t) => {
  const calls = []
  const { run } = await fixture(t, [provider('codex-cli', async ({ user }) => {
    calls.push(user)
    return { text: calls.length === 1 ? '{"schemaVersion":1}' : JSON.stringify({ ...template, slides: template.slides.slice(0, 1) }) }
  })])
  const { log, result } = await run()
  assert.match(calls[1], /출력 스키마/u)
  assert.equal(log.attempts, 2)
  assert.equal(log.fallback, false)
  assert.ok(result.warnings.some((warning) => warning.includes('5~8장')))
})

test('명시 공급자가 없을 때 대체하고 분석 대본에서 새 릴스 계획을 만든다', async (t) => {
  const { run, project, dataDirectory } = await fixture(t)
  const analysis = join(dataDirectory, 'projects', project.id, 'analysis')
  await mkdir(analysis, { recursive: true })
  await writeFile(join(analysis, 'transcript.json'), JSON.stringify({
    durationSec: 20, segments: [{ start: 0, end: 2, language: 'ko', text: '내부 시험 문구' }],
  }))
  await writeFile(join(analysis, 'track.json'), '{}')
  const { result, saved, log } = await run({ target: 'reel', provider: 'anthropic-api' })
  assert.ok(result.planId)
  assert.equal(saved.source.path, '')
  assert.equal(saved.source.durationSec, 20)
  assert.equal(log.attempts, 0)
  assert.equal(log.fallback, true)
})

test('공급자 작업을 취소하면 재시도나 대체 결과를 만들지 않는다', async (t) => {
  let launched
  const ready = new Promise((resolve) => { launched = resolve })
  const { request, start, wait } = await fixture(t, [provider('codex-cli', async (_, { signal }) => {
    launched()
    return new Promise((_, reject) => signal.addEventListener('abort', () => reject(signal.reason), { once: true }))
  })])
  const { body: job } = await start({ target: 'cardnews', brief: { topic: '연습' } })
  await ready
  assert.equal((await request(`jobs/${job.id}/cancel`, {})).status, 202)
  const finished = await wait(job.id)
  assert.equal(finished.status, 'cancelled')
  assert.equal(finished.deckId, undefined)
})

test('구성 규칙은 한 프레임 이내로 보정된 자막과 권유 끝점을 경고하지 않는다', () => {
  const { validateComposition } = require('../src/main/engine/compose/compose-job.ts')
  const { reelExample } = require('../src/main/engine/compose/rules.ts')
  const raw = structuredClone(reelExample)
  const duration = 20 + 0.0000625
  const input = { target: 'reel', duration, hasTrack: true, brief: { keyword: '표현' },
    lines: [{ start: 3, end: 5, language: 'en', text: 'Count on me.' }] }
  const { findings, value, warnings } = validateComposition(raw, catalog, input, true)
  assert.deepEqual(findings, [])
  assert.equal(value.items.find(({ id }) => id === 'cta').end, duration)
  assert.ok(warnings.every((warning) => !warning.includes('영상 길이')))
})

test('AI 응답의 점프컷을 무시하고 사용자가 고른 값만 저장한다', () => {
  const { validateComposition } = require('../src/main/engine/compose/compose-job.ts')
  const { reelExample } = require('../src/main/engine/compose/rules.ts')
  const input = { target: 'reel', duration: 20, hasTrack: true, brief: {},
    lines: [{ start: 3, end: 5, language: 'en', text: 'Count on me.' }] }
  const raw = { ...reelExample, jumpcut: 'strong' }
  assert.equal(validateComposition(raw, catalog, input, true).value.jumpcut, undefined)
  assert.equal(validateComposition(raw, catalog, { ...input, jumpcut: 'light' }, true).value.jumpcut, 'light')
})

test('릴스와 카드뉴스 결과의 룩은 요청을 따르며 모델 색상 덮어쓰기는 무시한다', async (t) => {
  const { reelExample } = require('../src/main/engine/compose/rules.ts')
  const { validateComposition } = require('../src/main/engine/compose/compose-job.ts')
  const unexpected = { preset: 'mono', overrides: { surface: '#FFFFFF', text: '#000000' } }
  for (const [target, value] of [['reel', reelExample], ['cardnews', template]]) {
    for (const [brief, preset] of [[{ look: 'clean' }, 'clean'], [{ look: 'friendly' }, 'friendly'], [{}, 'clean']]) {
      const result = validateComposition({ ...value, theme: unexpected }, catalog,
        { target, brief, duration: 20, hasTrack: true, lines: [{ start: 3, end: 5, language: 'en', text: 'Count on me.' }] }, true)
      assert.deepEqual(result.value.theme, { preset })
    }
  }
  const { run } = await fixture(t, [provider('codex-cli', async () => ({
    text: JSON.stringify({ ...template, theme: unexpected }),
  }))])
  const { saved } = await run({ brief: { topic: '연습', look: 'bold' } })
  assert.deepEqual(saved.theme, { preset: 'bold' })
})

test('직접 선택한 카드 템플릿은 규칙 대체에서도 장면 순서를 보존한다', async (t) => {
  const { run } = await fixture(t)
  const chosen = catalog.templates.find(({ id }) => id === 'tpl.quiz')
  assert.ok(chosen?.deck)
  const { saved } = await run({ provider: 'rules', templateId: chosen.id })
  assert.deepEqual(saved.slides.map(({ cardId }) => cardId), chosen.deck.slides.map(({ cardId }) => cardId))
  assert.ok(saved.title.includes('내부 시험 문구'))
})

test('MCP 제출은 앱의 요청서·검증기를 공유하고 파손된 계획과 덱은 저장하지 않는다', async (t) => {
  const { request, dataDirectory, project } = await fixture(t)
  const { composePrompt, reelExample } = require('../src/main/engine/compose/rules.ts')
  const line = { start: 3, end: 5, language: 'en', text: 'Count on me.' }
  const analysis = join(dataDirectory, 'projects', project.id, 'analysis')
  await mkdir(analysis, { recursive: true })
  await writeFile(join(analysis, 'transcript.json'), JSON.stringify({ durationSec: 20, segments: [line] }))
  for (const name of ['track.json', 'mask.mkv']) await writeFile(join(analysis, name), '{}')
  const path = `projects/${project.id}/composition`
  const brief = { topic: '영어 표현', keyword: '표현', look: 'bold' }
  const prompt = await request(path + '/brief', { target: 'reel', brief })
  const expected = composePrompt(catalog, { target: 'reel', lines: [line], duration: 20, hasTrack: true, brief })
  assert.equal(prompt.status, 200)
  assert.equal(prompt.body.text, expected.system + '\n\n' + expected.user)
  for (const [target, folder] of [['reel', 'plans'], ['cardnews', 'decks']]) {
    const broken = await request(path + '/submit', { target, document: { schemaVersion: 1 } })
    assert.equal(broken.status, 400)
    assert.match(broken.body.error.message, /다시 제출/u)
    await assert.rejects(readFile(join(dataDirectory, 'projects', project.id, folder, 'latest')), { code: 'ENOENT' })
  }
  const reel = await request(path + '/submit', { target: 'reel', brief, jumpcut: 'light', document: { ...reelExample, jumpcut: 'strong',
    items: reelExample.items.filter(({ sceneId }) => sceneId !== 'title.hook') } })
  assert.equal(reel.status, 201)
  assert.ok(reel.body.warnings.some((warning) => warning.includes('도입 제목')))
  const snapshot = await request(`projects/${project.id}/plans/latest`)
  assert.equal(snapshot.body.id, reel.body.planId)
  assert.equal(snapshot.body.plan.theme.preset, 'bold')
  assert.equal(snapshot.body.plan.jumpcut, 'light')
  assert.ok(snapshot.body.plan.items.some(({ sceneId, start }) => /^(?:title\.|fx\.title)/u.test(sceneId) && start === 0))
  const deck = await request(path + '/submit', { target: 'cardnews', document: { ...template, slides: template.slides.slice(0, 1) } })
  assert.equal(deck.status, 201)
  assert.ok(deck.body.warnings.some((warning) => warning.includes('5~8장')))
  assert.equal((await request(`projects/${project.id}/decks/latest`)).body.id, deck.body.deckId)
})
