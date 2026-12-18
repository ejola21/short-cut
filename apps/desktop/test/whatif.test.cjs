const { test } = require('node:test')
const assert = require('node:assert/strict')
const { performance } = require('node:perf_hooks')
const { mkdtemp, rm, readFile } = require('node:fs/promises')
const { tmpdir } = require('node:os')
const { join } = require('node:path')
const Ajv = require('ajv')
const catalog = require('../../../packages/scenes/dist/catalog.json')
const schema = require('../../../packages/schema/plan.schema.json')
const topics = require('../../../tools/compose/whatif-topics.json')
const good = require('./fixtures/whatif/good.json')
const broken = require('./fixtures/whatif/broken.json')
const { validateWhatif, whatifByRules, expandWhatif, whatifSets, whatifPrompt, whatifInputSchema } = require('../src/main/engine/compose/whatif.ts')
const { generateWhatif, whatifStoryHandler } = require('../src/main/engine/compose/whatif-job.ts')
const { validatePlan, parsePlan } = require('../src/main/engine/render/validate-plan.ts')
const { checkRenderSource, prepareComposite } = require('../src/main/engine/render/render-job.ts')
const { previewHandler } = require('../src/main/engine/render/preview-job.ts')
const { renderLane } = require('../src/main/engine/render/worker-mode.ts')
const { enginePaths } = require('../src/main/engine/paths.ts')
const { Store } = require('../src/main/engine/store.ts')
const { JobQueue } = require('../src/main/engine/queue.ts')
const { createRouter } = require('../src/main/engine/router.ts')
const { invokeEngineRoute } = require('../src/main/engine/transport.ts')
const context = () => ({ signal: AbortSignal.timeout(5000), trackChild: () => () => {} })
function recorded(responses) {
  const requests = []
  const provider = { id: 'anthropic-api', detect: async () => ({ available: true }), complete: async (request) => {
    requests.push(request)
    const response = responses[Math.min(requests.length - 1, responses.length - 1)]
    if (response instanceof Error) throw response
    return { text: typeof response === 'string' ? response : JSON.stringify(response), usage: { input: 7, output: 5 } }
  } }
  return { requests, config: { providers: [provider], priority: [provider.id], model: () => 'fixture' } }
}

test('녹화 응답 성공, 오류 뒤 수정, 연속 오류 뒤 기본 이야기', async () => {
  for (const [responses, attempts, fallback] of [[[good], 1, false], [[broken, good], 2, false], [[broken, broken], 2, true], [['{bad', good], 2, false], [[new Error('private-key'), broken], 2, true]]) {
    const { requests, config } = recorded(responses)
    const result = await generateWhatif(topics[0], catalog, config, context())
    assert.equal(result.log.attempts, attempts)
    assert.equal(result.log.fallback, fallback)
    assert.deepEqual(result.log.usage, { input: responses[0] instanceof Error ? 7 : 7 * attempts, output: responses[0] instanceof Error ? 5 : 5 * attempts })
    assert.doesNotThrow(() => validateWhatif(result.story, catalog, 60, topics[0]))
    if (requests.length === 2) assert.ok(JSON.parse(requests[1].user).errors.length)
    assert.doesNotMatch(JSON.stringify(requests), /private-key/u)
    assert.doesNotMatch(JSON.stringify(result.log), /만약|three\./u)
  }
})

test('기존 네 공급자 계약과 미사용 공급자 건너뛰기를 재사용', async () => {
  for (const id of ['claude-cli', 'codex-cli', 'anthropic-api', 'openai-api']) {
    const { config } = recorded([good])
    config.providers[0].id = id
    config.priority = [id]
    const result = await generateWhatif(topics[0], catalog, config, context())
    assert.equal(result.log.provider, id)
    assert.equal(result.log.fallback, false)
    config.providers[0].detect = async () => ({ available: false })
    config.providers[0].complete = () => assert.fail('미사용 공급자 호출')
    const unavailable = await generateWhatif(topics[0], catalog, config, context())
    assert.equal(unavailable.log.provider, 'rules')
    assert.equal(unavailable.log.attempts, 0)
  }
})

test('규칙 경로는 고정 주제 다섯 개, 모든 세트와 길이에서 결정적으로 검사 통과', async () => {
  const inputs = [...topics, ...whatifSets(catalog).flatMap(({ id }) => [45, 60, 75].map((seconds) => ({ ...topics[0], firstSet: id, seconds })))]
  for (const input of inputs) {
    const one = await generateWhatif(input, catalog, undefined, context())
    const two = whatifByRules(input)
    assert.deepEqual(one.story, two)
    assert.equal(one.log.attempts, 0)
    assert.equal(new Set(one.story.beats.map(beat => beat.caption)).size, one.story.beats.length)
    assert.equal(new Set(one.story.beats.map(beat => beat.setShot.split('/')[0])).size, 3)
    const values = one.plan.items[0].params.counter.values
    assert.equal(values.at(-1)[1], one.story.counter.end)
    const direction = Math.sign(one.story.counter.end - one.story.counter.start)
    assert.ok(values.every(([, value], i) => !i || (value - values[i - 1][1]) * direction > 0))
    const validated = validatePlan(one.plan, catalog, { durationSec: input.seconds, transcript: false, track: false, mask: false })
    assert.deepEqual(validated.warnings, [])
    assert.deepEqual(validated.plan.items, one.plan.items)
    assert.equal(renderLane(one.plan), 'gpu')
  }
})

test('이야기의 형식, 장면 목록, 자막 간격·길이, 제목, 선택 질문, 반전과 숫자를 검사', () => {
  const mutations = [
    (s) => { s.beats[5].caption = s.beats[1].caption },
    (s) => { s.beats[5].caption = '무전기를 바라봅니다.' },
    (s) => { s.beats[5].caption = '비친 내가 먼저 움직입니다.' },
    (s) => { s.extra = 'code' }, (s) => { s.counter.start = '100' },
    (s) => { s.beats[3].setShot = 'three.subway/flight' },
    (s) => { s.beats[3].setShot = 'three.missing/walk' },
    (s) => { s.beats[0].t = 1 }, (s) => { s.beats[1].t = 4 },
    (s) => { s.beats[3].t = s.beats[2].t }, (s) => { s.beats.pop() },
    (s) => { s.beats[3].caption = '가'.repeat(41) },
    (s) => { s.beats[3].caption = '첫 줄\n다음 줄' },
    (s) => { delete s.beats[0].centerTitle },
    (s) => { s.ending = '그대로 기다립니다.' },
    (s) => { s.ending = '기다릴까요?' }, (s) => { s.ending = ', 기다릴까요?' },
    (s) => { s.beats[3].caption = '   ' }, (s) => { s.beats[0].counterValue = 99 },
    (s) => { s.reversal.at = 20 }, (s) => { s.reversal.at = 60 },
    (s) => { s.reversal.text = '다른 반전' },
    (s) => { s.counter.label = '남은 사람' },
    (s) => { s.counter.source = ' '; s.counter.label = '남은 사람' },
    (s) => { s.counter.end = s.counter.start },
    (s) => { s.beats[3].caption = '100명이 남았습니다.' },
    (s) => { s.beats[3].caption = '백 명이 남았습니다.' },
    (s) => { s.beats[3].caption = '１００명이 남았습니다.' },
    (s) => { s.beats.at(-1).caption = '다른 끝' },
    (s) => { for (let i = 0; i < 6; i++) s.beats[i].setShot = `${whatifSets(catalog)[i].id}/arrive` },
  ]
  for (const mutate of mutations) {
    const story = structuredClone(good)
    mutate(story)
    assert.throws(() => validateWhatif(story, catalog, 60), { code: 'invalid_input' }, mutate.toString())
  }
  const sourced = structuredClone(good)
  sourced.counter.label = '남은 사람'
  sourced.counter.source = '숫자판과 자막 인원: 사용자 제공 현장 집계, 2026-12-18'
  sourced.beats[3].caption = '100명이 남았습니다.'
  assert.doesNotThrow(() => validateWhatif(sourced, catalog, 60))
  assert.throws(() => validateWhatif(good, catalog, 60, { ...topics[0], firstSet: 'three.office' }))
})

test('장소 구간을 합치고 전체 시각의 숫자·문구를 공유하며 곡선과 숫자 지정값을 보존', () => {
  for (const curve of ['linear', 'ease-in', 'ease-out']) {
    const story = structuredClone(good)
    story.counter.curve = curve
    story.beats[7].counterValue = 37
    const plan = expandWhatif(story, 60)
    assert.deepEqual(plan.items.map(({ sceneId, start, end }) => [sceneId, start, end]), [
      ['three.gwanghwamun', 0, 15], ['three.sejongdaero', 15, 30], ['three.gwanghwamun', 30, 60],
    ])
    const table = plan.items[0].params.counter.values
    assert.deepEqual(table.find(([t]) => t === 17.5), [17.5, 37])
    assert.deepEqual(table.at(-1), [60, story.counter.end])
    const x = 15 / 60
    const f = curve === 'linear' ? x : curve === 'ease-in' ? x * x : 1 - (1 - x) ** 2
    assert.equal(table.find(([t]) => t === 15)[1], story.counter.start + (story.counter.end - story.counter.start) * f)
    for (const segment of plan.items) {
      assert.deepEqual(segment.params.counter.values, table)
      assert.deepEqual(segment.params.captions, plan.items[0].params.captions)
      assert.equal(segment.params.shots[0].start, 0)
      assert.equal(segment.params.shots.at(-1).end, segment.end - segment.start)
    }
    assert.equal(plan.items[0].params.shots[0].end, 15)
    assert.equal(plan.items[0].params.center[0].text, good.question)
    assert.equal(plan.items[0].params.center[1].text, '')
    assert.equal(plan.items[0].params.captions.at(-1).text, good.ending)
  }
})

test('숫자판 선택·사용자 값 보존, 긴 출처도 장면 옵션 검사를 통과', async () => {
  for (const counter of ['survivors', 'countdown', { label: '남은 물', unit: '병', start: 30, end: 2, curve: 'ease-in' },
    { label: '남은 물', unit: '병', start: 30, end: 2, curve: 'linear', source: '자료'.repeat(250) }]) {
    const input = { ...topics[0], counter }
    const result = await generateWhatif(input, catalog, undefined, context())
    assert.doesNotThrow(() => validateWhatif(result.story, catalog, 60, input))
    if (typeof counter === 'object') {
      assert.equal(result.story.counter.start, counter.start)
      assert.equal(result.story.counter.end, counter.end)
      assert.equal(result.story.counter.source, counter.source)
    }
    assert.deepEqual(validatePlan(result.plan, catalog, { durationSec: 60 }).warnings, [])
    const mismatch = structuredClone(result.story)
    mismatch.counter.start += 1
    assert.throws(() => validateWhatif(mismatch, catalog, 60, input))
  }
})

test('새 계획은 whatif 필수, 기존 계획은 whatif 금지, 입력은 지정된 길이·숫자판만 허용', () => {
  const plan = expandWhatif(good, 60)
  assert.doesNotThrow(() => parsePlan(plan))
  const check = new Ajv({ strict: true }).compile(schema)
  assert.equal(check({ ...plan, whatif: undefined }), false)
  assert.equal(check({ ...plan, source: { kind: 'graphic', durationSec: 60, background: '#000000' } }), false)
  const input = new Ajv({ strict: true }).compile(whatifInputSchema)
  assert.equal(input(topics[0]), true)
  for (const extra of [{ seconds: 50 }, { counter: 'other' }, { counter: {} }, { question: ' ' }, { code: 'run()' }]) assert.equal(input({ ...topics[0], ...extra }), false)
  const custom = { ...good.counter, source: '직접 조사한 표' }
  assert.equal(input({ ...topics[0], counter: custom }), true)
  const prompt = whatifPrompt(topics[0], catalog, ['자막 간격 오류'])
  assert.match(prompt.system, /JSON 객체 하나/u)
  assert.deepEqual(JSON.parse(prompt.user).errors, ['자막 간격 오류'])
})

async function fixture(t, config) {
  const directory = await mkdtemp(join(tmpdir(), 'whatif-test-'))
  const paths = enginePaths(directory)
  const store = await Store.load(paths)
  const queue = new JobQueue(store, { handlers: [whatifStoryHandler(paths, catalog, config)] })
  t.after(async () => { await queue.stop(); await rm(directory, { recursive: true, force: true }) })
  const project = await store.createProject({ kind: 'reel' })
  const route = createRouter(store, queue, 'test', async () => ({}))
  const request = (method, path, body) => invokeEngineRoute(route, method, path, body)
  return { paths, store, queue, project, request }
}

test('포트 없이 POST가 AI 완료 전에 2초 안에 jobId 반환, AI 차선 대기·저장·결과 연결', async (t) => {
  let release
  const waiting = new Promise((resolve) => { release = resolve })
  const { config } = recorded([good])
  config.providers[0].complete = async () => { await waiting; return { text: JSON.stringify(good) } }
  const { paths, store, project, request } = await fixture(t, config)
  const started = performance.now()
  const response = await request('POST', `/v1/projects/${project.id}/whatif-story`, topics[0])
  assert.equal(response.status, 202)
  assert.ok(performance.now() - started < 2000)
  assert.ok(response.body.jobId)
  assert.equal(store.getJob(response.body.jobId).type, 'whatif-story')
  const second = await request('POST', `/v1/projects/${project.id}/whatif-story`, topics[0])
  assert.equal(second.status, 202)
  release()
  for (const id of [response.body.jobId, second.body.jobId]) {
    while (store.getJob(id).status === 'working') await new Promise((resolve) => setTimeout(resolve, 5))
    const job = store.getJob(id)
    assert.equal(job.status, 'completed', JSON.stringify(job.error))
    const result = await request('GET', `/v1/jobs/${id}/result`)
    const saved = JSON.parse(await readFile(paths.plan(project.id, result.body.planId).info.file, 'utf8'))
    assert.deepEqual(saved.whatif, good)
    assert.equal((await checkRenderSource(paths, project.id, { planId: job.planId }, catalog)).source.kind, 'whatif')
    // Preview preflight must not probe an absent source recording.
    const preview = previewHandler(paths, { probe: () => assert.fail() }, { catalog })
    assert.equal(await preview.preflight({ planId: job.planId, times: [0, 30, 59] }, project), 'gpu')
    assert.deepEqual(result.body.warnings, [])
    // Composite preparation creates a generated base, without analysis or Electron.
    const calls = []
    const ctx = { job, input: { planId: job.planId, outputName: 'test' }, jobDir: paths.logs,
      ...context(), progress() {}, warn: async () => {}, log: { info() {}, error() {} } }
    const prepared = await prepareComposite('render', paths, { ffmpeg: async (args) => calls.push(args) }, { catalog, sceneDirectory: '' }, ctx)
    assert.equal(calls.length, 1)
    assert.ok(calls[0].includes('color=c=0x000000:s=1080x1920:r=30'))
    assert.equal(prepared.duration, 60)
    assert.equal(prepared.setup.transcript, undefined)
  }
})

test('입력 오류·잘못된 장소·카드뉴스 거부, 취소는 기본 이야기로 대체하지 않음', async (t) => {
  const { project, request, store } = await fixture(t)
  for (const input of [{ ...topics[0], firstSet: 'three.missing' }, { ...topics[0], seconds: 50 }, null]) {
    assert.equal((await request('POST', `/v1/projects/${project.id}/whatif-story`, input)).status, 400)
  }
  const card = await store.createProject({ kind: 'cardnews' })
  assert.equal((await request('POST', `/v1/projects/${card.id}/whatif-story`, topics[0])).status, 400)
  const abort = new AbortController()
  const { config } = recorded([good])
  config.providers[0].complete = async () => { abort.abort(); throw Error('cancelled') }
  await assert.rejects(generateWhatif(topics[0], catalog, config, { ...context(), signal: abort.signal }), { name: 'AbortError' })
})

test('AI 반전도 장소에 없는 소품이나 구현하지 않은 동작이면 거부', () => {
  for (const [setShot, text] of [
    ['three.gwanghwamun/reversal', '그때, 무전기가 눈앞에 보입니다.'],
    ['three.sejongdaero/reversal', '그때, 빈 버스가 내 앞에 섭니다.'],
    ['three.cheonggyecheon/reversal', '그때, 물에 비친 내가 먼저 움직입니다.'],
  ]) {
    const story = structuredClone(good)
    const beat = story.beats.find(beat => beat.t === story.reversal.at)
    beat.setShot = setShot
    beat.caption = text
    story.reversal.text = text
    assert.throws(() => validateWhatif(story, catalog, 60), /소품|광경/u)
  }
})
