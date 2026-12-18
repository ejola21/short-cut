const assert = require('node:assert/strict')
const { readFileSync } = require('node:fs')
const { join } = require('node:path')
const { test } = require('node:test')
const Ajv = require('ajv')
const { parse } = require('yaml')

const read = (path) => readFileSync(join(__dirname, '..', path))
const readJson = (path) => JSON.parse(read(path))

test('API 계약 사본은 아키텍처 계약 정본과 바이트 단위로 같다', () => {
  assert.deepEqual(
    read('contract.yaml'),
    read('../../_bmad-output/arch-epic-e1-engine-host/contract.yaml'),
    '작업 API 계약 사본을 정본과 동기화해 주세요.',
  )
})

test('작업 API 요청과 응답 예제가 OpenAPI 스키마를 따른다', () => {
  const { components } = parse(read('contract.yaml').toString('utf8'))
  const ajv = new Ajv()
  ajv.addKeyword('components')
  ajv.addFormat('date-time', (value) => /^\d{4}-\d{2}-\d{2}T.*Z$/.test(value) && !Number.isNaN(Date.parse(value)))
  for (const name of ['Plan', 'SceneManifest', 'Deck']) delete components.schemas[name]
  ajv.addSchema({ components }, 'urn:short-cut:api')
  const id = '01K8M000000000000000000001'
  const time = '2026-12-06T00:00:00.000Z'
  const artifact = { kind: 'text', path: '/jobs/result.txt', bytes: 9, label: '점검 결과' }
  const job = { id, projectId: id, type: 'selftest', status: 'completed', input: {},
    progress: { stage: 'completed', percent: 100, message: '작업을 완료했습니다.' },
    createdAt: time, updatedAt: time, artifacts: [artifact] }
  const samples = {
    Health: { apiVersion: 'v1', engineVersion: '0.0.0', runtime: { tools: { ffmpeg: 'ready', whisper: 'missing' }, models: { whisperSmall: 'installing', whisperMedium: 'missing' } } },
    ProjectCreate: { kind: 'reel', sourcePath: '/input.mp4' },
    Project: { id, kind: 'reel', title: '제목 없는 프로젝트', createdAt: time, updatedAt: time },
    JobStart: { projectId: id, type: 'narrate', input: {} },
    Job: job,
    Artifact: { ...artifact, kind: 'audio', path: '/jobs/narration.wav' },
    Voice: { provider: 'builtin', id: 'Yuna', name: '내장 한국어', default: true, previewPath: '/voice-previews/builtin-Yuna.wav', previewAvailable: false },
    ErrorBody: { error: { code: 'worker_crashed', message: '작업을 다시 시도해 주세요.', retryable: true } },
  }
  for (const [name, value] of Object.entries(samples)) {
    const validate = ajv.getSchema(`urn:short-cut:api#/components/schemas/${name}`)
    assert.ok(validate(value), `${name}: ${JSON.stringify(validate.errors)}`)
  }
  assert.equal(ajv.getSchema('urn:short-cut:api#/components/schemas/Job')({ ...job, status: 'queued' }), false)
})

test('계획 v1은 정상 예제를 받고 잘못된 예제를 거부한다', () => {
  const schema = readJson('plan.schema.json')
  const validate = new Ajv({ allErrors: true }).compile(schema)
  const valid = readJson('examples/plan.valid.json')
  assert.ok(validate(valid), JSON.stringify(validate.errors))
  for (const jumpcut of ['none', 'light', 'strong']) assert.ok(validate({ ...valid, jumpcut }))
  assert.equal(validate({ ...valid, jumpcut: 1.15 }), false)
  assert.equal(validate(readJson('examples/plan.invalid.json')), false)
  const defaulted = structuredClone(valid)
  delete defaulted.output.fps
  assert.ok(new Ajv({ useDefaults: true }).compile(schema)(defaulted))
  assert.equal(defaulted.items[0].layer, undefined)
  assert.equal(defaulted.output.fps, 30)
  assert.ok(validate({ ...valid, output: { ...valid.output, fps: 60 } }))
  assert.equal(validate({ ...valid, output: { ...valid.output, fps: 15 } }), false)
  assert.equal(validate({ ...valid, items: [{ ...valid.items[0], layer: 0 }] }), false)
  assert.equal(validate({ ...valid, seed: 2147483648 }), false)
  assert.equal(validate({ ...valid, output: { ...valid.output, fps: 0 } }), false)
  assert.equal(validate({ ...valid, items: [{ ...valid.items[0], other: true }] }), false)
  assert.ok(validate({ ...valid, items: [{ ...valid.items[0], start: 60, end: 30 }] }))
})

test('대본 구간은 한국어·영어·일본어 언어 코드를 저장한다', () => {
  const validate = new Ajv().compile(readJson('transcript.schema.json'))
  const core = { id: 's0', start: 0, end: 1, text: '', words: [] }
  const transcript = { schemaVersion: 1, language: 'ko', model: 'medium', durationSec: 1 }
  const withSegment = (segment) => ({ ...transcript, segments: [segment] })
  for (const language of ['ko', 'en', 'ja']) assert.ok(validate({ ...withSegment({ ...core, language }), language }))
  assert.equal(validate(withSegment({ ...core, language: 'de' })), false)
  assert.equal(validate(withSegment(core)), false)
})

test('계획 룩은 clean으로 기본 설정되고 등록한 토큰만 덮어쓸 수 있다', () => {
  const validate = new Ajv({ useDefaults: true }).compile(readJson('plan.schema.json'))
  const plan = readJson('examples/plan.valid.json')
  assert.ok(validate(plan))
  assert.deepEqual(plan.theme, { preset: 'clean' })
  assert.ok(validate({ ...plan, theme: { preset: 'friendly', overrides: { accent: '#FF77CC', surfaceOpacity: 0 } } }))
  assert.equal(validate({ ...plan, theme: { preset: 'bold', overrides: { fontBody: 'Verdana' } } }), false)
  assert.equal(validate({ ...plan, theme: { preset: 'bold', overrides: { accent: 'url(http://example.com)' } } }), false)
})

test('장면 번호는 M01~M100과 R01~R119를 받고 릴리컷 프리셋 옵션을 보존한다', () => {
  const validate = new Ajv().addSchema(readJson('plan.schema.json'), 'plan.schema.json')
    .compile(readJson('scene.schema.json'))
  const base = JSON.parse(readFileSync(join(__dirname, '../../scenes/grade/moody/scene.json')))
  for (const legacyId of ['R01', 'R119']) assert.ok(validate({ ...base, legacyId }))
  for (const legacyId of ['R00', 'R120', 'M101', 'r05']) assert.equal(validate({ ...base, legacyId }), false)
  const presets = [{ id: 'variant', legacyId: 'R119', options: {}, sfx: {
    reelycut: 'whip-pan', fixed: [{ sound: 'click', at: 'start' }],
  } }]
  assert.ok(validate({ ...base, presets }))
  assert.equal(validate({ ...base, presets: [{ ...presets[0], options: undefined }] }), false)
  assert.ok(validate({ ...base, presets: [{ id: 'original', name: '기본', params: {} }] }))
})


test('three 장면과 영상 없는 견본 계획이 스키마를 따른다', () => {
  const ajv = new Ajv().addSchema(readJson('plan.schema.json'), 'plan.schema.json')
  const validate = ajv.compile(readJson('scene.schema.json'))
  const scene = readJson('../scenes/three/alien-seoul/scene.json')
  assert.ok(validate(scene), JSON.stringify(validate.errors))
  assert.ok(ajv.getSchema('plan.schema.json')(scene.sample))
  assert.equal(validate({ ...scene, kind: 'webgl' }), false)
  assert.equal(validate({ ...scene, category: 'full' }), false)
  assert.equal(validate({ ...scene, layerHint: 'behind' }), false)
})

test('whatif 계획은 이야기·숫자판·반전을 포함하고 기존 계획과 구분한다', () => {
  const validate = new Ajv({ strict: true, allErrors: true }).compile(readJson('plan.schema.json'))
  const story = {
    set: 'three.subway', question: '만약 열차가 멈춘다면?',
    counter: { label: '남은 시간 (가정)', unit: '초', start: 45, end: 0, curve: 'linear' },
    beats: [{ t: 0, setShot: 'three.subway/arrive', caption: '열차가 멈춥니다.', centerTitle: '만약 열차가 멈춘다면?' }],
    reversal: { at: 40, kind: 'signal', text: '그때, 신호가 들어옵니다.' }, ending: '나갈까요, 기다릴까요?',
  }
  const plan = { schemaVersion: 1, kind: 'reel', output: { width: 1080, height: 1920 }, seed: 0,
    source: { kind: 'whatif', durationSec: 45 }, whatif: story, items: [] }
  assert.ok(validate(plan), JSON.stringify(validate.errors))
  assert.equal(validate({ ...plan, whatif: undefined }), false)
  assert.equal(validate({ ...plan, source: { kind: 'graphic', durationSec: 45, background: '#000000' } }), false)
  for (const patch of [{ code: 'render()' }, { counter: { ...story.counter, curve: 'random' } },
    { beats: [{ ...story.beats[0], caption: '여러\n줄' }] }, { reversal: undefined }]) {
    assert.equal(validate({ ...plan, whatif: { ...story, ...patch } }), false)
  }
})
