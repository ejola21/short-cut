const { test } = require('node:test')
const assert = require('node:assert/strict')
const { mkdtemp, rm, readFile } = require('node:fs/promises')
const { join, resolve } = require('node:path')
const { tmpdir } = require('node:os')
const catalog = require('../../../packages/scenes/dist/catalog.json')
const good = require('./fixtures/whatif/topics-good.json')
const { generateWhatifTopics, loadTopicLists, normalizeTopic, validTopic, whatifTopicsHandler, topicsInputSchema } = require('../src/main/engine/compose/whatif-topics.ts')
const { Store } = require('../src/main/engine/store.ts')
const { enginePaths } = require('../src/main/engine/paths.ts')
const { JobQueue } = require('../src/main/engine/queue.ts')
const { createRouter } = require('../src/main/engine/router.ts')
const { invokeEngineRoute } = require('../src/main/engine/transport.ts')
const Ajv = require('ajv')
const context = () => ({ signal: AbortSignal.timeout(5000), trackChild: () => () => {} })
const directory = resolve(__dirname, '../../../packages/scenes/dist')
const lists = () => loadTopicLists(catalog, directory)
function recorded(responses, id = 'anthropic-api') {
  const requests = []
  return { requests, config: { priority: [id], model: () => 'fixture', providers: [{ id,
    detect: async () => ({ available: true }), complete: async (request) => {
      requests.push(request)
      const response = responses[Math.min(requests.length - 1, responses.length - 1)]
      if (response instanceof Error) throw response
      return { text: typeof response === 'string' ? response : JSON.stringify(response), usage: { input: 7, output: 5 } }
    } }] } }
}
function check(topics, input = {}) {
  assert.equal(topics.length, 5)
  assert.ok(new Set(topics.map(({ set }) => set)).size >= 4)
  const excluded = new Set([input.draft ?? '', ...input.recent ?? []].map(normalizeTopic))
  for (const topic of topics) {
    assert.ok(validTopic(topic, catalog, excluded), JSON.stringify(topic))
    excluded.add(normalizeTopic(topic.question))
  }
}

test('네 공급자의 녹화 응답을 한 번만 호출하고 다섯 주제 반환', async () => {
  for (const id of ['anthropic-api', 'openai-api', 'claude-cli', 'codex-cli']) {
    const { config, requests } = recorded([good], id)
    const result = await generateWhatifTopics({}, catalog, await lists(), config, context())
    assert.deepEqual(result.topics, good)
    assert.equal(result.log.fallback, false)
    assert.equal(requests.length, 1)
    assert.equal(result.log.provider, id)
    assert.deepEqual(result.log.usage, { input: 7, output: 5 })
  }
})

test('요청에는 정확한 장소명·4개 이상 세트·짧고 시각적인 반전·이름과 값 규칙 전달', async () => {
  const { config, requests } = recorded([good])
  await generateWhatifTopics({}, catalog, await lists(), config, context())
  assert.deepEqual(JSON.parse(requests[0].user).sets, [
    ['three.gwanghwamun', '광화문광장'], ['three.sejongdaero', '세종대로'],
    ['three.underground-store', '지하 편의점'], ['three.office', '12층 사무실'],
    ['three.cheonggyecheon', '청계천'], ['three.subway', '지하철 2호선'],
  ].map(([id, place]) => ({ id, place })).sort((a, b) => a.id.localeCompare(b.id)))
  assert.match(requests[0].system, /최소 4개/u)
  assert.match(requests[0].system, /남은 거리 850m \(가정\)/u)
  assert.match(requests[0].system, /카메라에 보이는 구체적 사건/u)
  assert.match(requests[0].system, /40자 이내/u)
  assert.doesNotMatch(requests[0].system, /밝은 낮, 누구나/u)
})

test('시간 군더더기·숫자판 표현·세트 밖 장소·보이지 않는 반전 거부', () => {
  for (const time of ['밝은 낮', '한낮에', '대낮', '환한 낮']) {
    assert.equal(validTopic({ ...good[0], question: good[0].question.replace('만약', `만약 ${time}`) }, catalog, new Set()), false)
  }
  for (const counter of ['남은 거리 숫자판: 850m(가정)', '남은 횟수판 5회 (가정)', '남은 거리 (가정)']) {
    assert.equal(validTopic({ ...good[0], counter }, catalog, new Set()), false)
  }
  for (const [set, question] of [
    ['three.office', '만약 서울역 앞 사무실에서 나만 남는다면?'],
    ['three.office', '만약 서울역 앞 12층 사무실에 나만 남는다면?'],
    ['three.subway', '만약 서울역행 지하철 2호선에 나만 남는다면?'],
    ['three.office', '만약 청계천 앞 12층 사무실에 나만 남는다면?'],
    ['three.subway', '만약 서울 2호선에서 나만 남는다면?'],
  ]) assert.equal(validTopic({ ...good[0], set, question }, catalog, new Set()), false)
  for (const twist of ['그때, 내 발밑에서 박수 소리가 납니다.', '실제로는 혼자라는 걸 깨닫습니다.', '가'.repeat(41)]) {
    assert.equal(validTopic({ ...good[0], twist }, catalog, new Set()), false)
  }
  assert.ok(validTopic({ ...good[0], counter: '남은 거리 850m (가정)', twist: '그때, 문 너머의 내가 손을 흔듭니다.' }, catalog, new Set()))
  const visual = '그때, 커다란 문 너머의 내가 손을 흔들자 하늘의 문이 천천히 닫힙니다.'
  assert.equal([...visual].length, 40)
  assert.ok(validTopic({ ...good[0], twist: visual }, catalog, new Set()))
  assert.equal(validTopic({ ...good[0], twist: `${visual}!` }, catalog, new Set()), false)
})

test('한 세트에 몰린 응답은 중복 세트 한 개만 수용하고 재요청·기본 목록으로 다양성 보장', async () => {
  const source = await lists()
  const group = source.find((topics) => topics[0].set === 'three.gwanghwamun')
  for (const retry of [good.slice(1, 4), group]) {
    const { config, requests } = recorded([group, retry])
    const result = await generateWhatifTopics({}, catalog, source, config, context())
    check(result.topics)
    assert.equal(requests.length, 2)
    assert.equal(JSON.parse(requests[1].user).count, 3)
    assert.deepEqual(JSON.parse(requests[1].user).accepted, group.slice(0, 2))
    assert.equal(result.log.fallback, retry === group)
  }
  const { config } = recorded([[...group.slice(0, 2), ...good.slice(1, 4)]])
  const result = await generateWhatifTopics({}, catalog, source, config, context())
  check(result.topics)
  assert.equal(new Set(result.topics.map(({ set }) => set)).size, 4)
  assert.equal(result.log.attempts, 1)
  assert.equal(result.log.fallback, false)
})

test('잘못된 항목만 버리고 부족한 개수만 한 번 재요청', async () => {
  const first = [good[0], { ...good[1], set: 'three.alien-seoul' }, { ...good[2], counter: ' ' },
    { ...good[3], twist: '줄\n바꿈' }, { ...good[4], question: '질문만 있는 문장?' }]
  const { config, requests } = recorded([first, good.slice(1)])
  const result = await generateWhatifTopics({}, catalog, await lists(), config, context())
  assert.deepEqual(result.topics, good)
  assert.equal(result.log.attempts, 2)
  const retry = JSON.parse(requests[1].user)
  assert.equal(retry.count, 4)
  assert.deepEqual(retry.accepted, [good[0]])
})

test('AI 없음·오류·형식 실패는 세트가 다양한 결정적 기본 목록으로 보충', async () => {
  const source = await lists()
  assert.equal(source.length, 6)
  assert.ok(source.every((group) => group.length >= 5))
  const one = await generateWhatifTopics({}, catalog, source, undefined, context())
  const two = await generateWhatifTopics({}, catalog, source, undefined, context())
  assert.deepEqual(one.topics, two.topics)
  assert.equal(new Set(one.topics.map(({ set }) => set)).size, 5)
  for (const responses of [[new Error('private-key')], ['{invalid'], [[good[0]]]]) {
    const { config, requests } = recorded(responses)
    const result = await generateWhatifTopics({}, catalog, source, config, context())
    check(result.topics)
    assert.equal(result.log.attempts, 2)
    assert.equal(result.log.fallback, true)
    assert.doesNotMatch(JSON.stringify(requests) + JSON.stringify(result.log), /private-key/u)
  }
  const changed = await generateWhatifTopics({ draft: '다른 이야기' }, catalog, source, undefined, context())
  assert.notDeepEqual(changed.topics, one.topics)
})

test('정규화한 최근 질문·초안·추천 내부 중복을 AI와 기본 목록 모두에서 제외', async () => {
  const source = await lists()
  const input = { draft: good[0].question.replaceAll(' ', ''), recent: [good[1].question.replace('?', '？')] }
  const { config, requests } = recorded([[good[0], good[1], good[2], good[2], good[3]], [good[0], good[4]]])
  const result = await generateWhatifTopics(input, catalog, source, config, context())
  check(result.topics, input)
  assert.equal(JSON.parse(requests[1].user).count, 3)
  assert.equal(result.log.fallbackCount, 2)
  const fallback = await generateWhatifTopics(input, catalog, source, undefined, context())
  check(fallback.topics, input)
  assert.equal(fallback.log.attempts, 0)
})

test('정적 검사와 입력 스키마, 취소 시 기본 주제로 대체하지 않음', async () => {
  for (const patch of [{ question: '질문?' }, { question: '만약 질문' }, { set: 'three.missing' },
    { twist: '가'.repeat(41) }, { twist: ' ' }, { counter: '' }, { counter: '줄\n바꿈' }, { extra: true }]) {
    assert.equal(validTopic({ ...good[0], ...patch }, catalog, new Set()), false)
  }
  const validate = new Ajv({ strict: true }).compile(topicsInputSchema)
  for (const input of [{}, { draft: '', recent: [] }]) assert.equal(validate(input), true)
  for (const input of [null, { recent: Array(11).fill('질문') }, { recent: [2] }, { draft: '가'.repeat(121) }, { extra: true }]) assert.equal(validate(input), false)
  const abort = new AbortController()
  const { config } = recorded([good])
  config.providers[0].complete = async () => { abort.abort(); throw Error('cancelled') }
  await assert.rejects(generateWhatifTopics({}, catalog, await lists(), config, { ...context(), signal: abort.signal }), { name: 'AbortError' })
})

test('포트 없는 API는 2초 안에 jobId 반환, 최근 10개 자동 조회·명시적 빈 목록·결과 저장·재시작 복원', async (t) => {
  const root = await mkdtemp(join(tmpdir(), 'whatif-topics-'))
  const paths = enginePaths(root)
  const store = await Store.load(paths)
  const project = await store.createProject({ kind: 'reel' })
  for (let i = 0; i < 12; i++) {
    const job = await store.createJob({ projectId: project.id, type: 'whatif-story', input: { question: `만약 내가 ${i}번이라면?` } })
    await store.updateJob(job.id, (state) => ({ ...state, status: 'completed' }))
  }
  const recent = store.recentWhatifQuestions()
  assert.equal(recent.length, 10)
  const { config, requests } = recorded([good])
  let release
  const gate = new Promise((resolve) => { release = resolve })
  const complete = config.providers[0].complete
  config.providers[0].complete = async (request) => { await gate; return complete(request) }
  const handler = whatifTopicsHandler(store, catalog, directory, config)
  assert.equal(handler.lane, 'ai')
  const queue = new JobQueue(store, { handlers: [handler] })
  t.after(async () => { release(); await queue.stop(); await rm(root, { recursive: true, force: true }) })
  const route = createRouter(store, queue, 'test', async () => ({}))
  const request = (method, path, body) => invokeEngineRoute(route, method, path, body)
  for (const body of [null, { recent: 'bad' }]) assert.equal((await request('POST', '/v1/whatif/topics', body)).status, 400)
  const started = performance.now()
  const response = await request('POST', '/v1/whatif/topics', {})
  assert.equal(response.status, 202)
  assert.ok(performance.now() - started < 2000)
  const id = response.body.jobId
  assert.equal(store.getJob(id).type, 'whatif-topics')
  release()
  while (store.getJob(id).status === 'working') await new Promise((resolve) => setTimeout(resolve, 5))
  assert.equal(store.getJob(id).status, 'completed', JSON.stringify(store.getJob(id).error))
  assert.deepEqual(JSON.parse(requests[0].user).recent, recent)
  const result = await request('GET', `/v1/jobs/${id}/result`)
  assert.deepEqual(result.body.topics, good)
  const saved = JSON.parse(await readFile(result.body.artifacts[0].path, 'utf8'))
  assert.deepEqual(saved.topics, good)
  const next = await request('POST', '/v1/whatif/topics', { recent: [] })
  while (store.getJob(next.body.jobId).status === 'working') await new Promise((resolve) => setTimeout(resolve, 5))
  assert.deepEqual(JSON.parse(requests[1].user).recent, [])
  const restored = await Store.load(paths)
  assert.deepEqual(restored.getJob(id).topics, good)
  assert.deepEqual(restored.recentWhatifQuestions(), recent)
})
