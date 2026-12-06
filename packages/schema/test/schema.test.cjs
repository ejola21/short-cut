const assert = require('node:assert/strict')
const { readFileSync } = require('node:fs')
const { join } = require('node:path')
const { test } = require('node:test')
const Ajv = require('ajv')
const { parse } = require('yaml')

const read = (path) => readFileSync(join(__dirname, '..', path))
const readJson = (path) => JSON.parse(read(path))

test('API 계약은 정본과 일치하며 E7 반영 대기 구간만 따로 비교한다', () => {
  const local = read('contract.yaml').toString()
  const canonical = read('../../_bmad-output/arch-epic-e1-engine-host/contract.yaml').toString()
  if (local === canonical) return
  const summary = local.replace(/^  +# E7-PENDING-(PATHS|SCHEMAS|PROPERTIES)-START\n[\s\S]*?^  +# E7-PENDING-\1-END\n/gmu, '')
  assert.equal(summary, canonical, '작업 API 계약 사본을 정본과 동기화해 주세요.')
  const { paths } = parse(local)
  for (const [method, path] of [
    ['get', '/v1/catalog'], ['get', '/v1/projects/{id}/analysis'], ['put', '/v1/projects/{id}/transcript'],
    ['get', '/v1/projects/{id}/plans/latest'], ['get', '/v1/projects/{id}/decks/latest'],
    ['post', '/v1/projects/{id}/plans'], ['post', '/v1/projects/{id}/decks'],
    ['get', '/v1/projects/{id}/ui-state'], ['put', '/v1/projects/{id}/ui-state'],
    ['get', '/v1/settings'], ['put', '/v1/settings'], ['put', '/v1/secrets/{provider}'], ['get', '/v1/providers'],
  ]) assert.ok(paths[path][method].operationId)
})

test('작업 API 요청과 응답 예제가 OpenAPI 스키마를 따른다', () => {
  const { components } = parse(read('contract.yaml').toString('utf8'))
  const ajv = new Ajv()
  ajv.addKeyword('components')
  ajv.addFormat('date-time', (value) => /^\d{4}-\d{2}-\d{2}T.*Z$/.test(value) && !Number.isNaN(Date.parse(value)))
  for (const name of ['Plan', 'Deck']) delete components.schemas[name]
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
    JobStart: { projectId: id, type: 'selftest', input: {} },
    Job: job,
    Artifact: artifact,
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

test('대본 구간은 한국어 또는 영어 언어 코드를 저장한다', () => {
  const validate = new Ajv().compile(readJson('transcript.schema.json'))
  const core = { id: 's0', start: 0, end: 1, text: '', words: [] }
  const transcript = { schemaVersion: 1, language: 'ko', model: 'medium', durationSec: 1 }
  const withSegment = (segment) => ({ ...transcript, segments: [segment] })
  for (const language of ['ko', 'en']) assert.ok(validate(withSegment({ ...core, language })))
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
