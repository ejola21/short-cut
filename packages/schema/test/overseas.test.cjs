const { test } = require('node:test')
const assert = require('node:assert/strict')
const Ajv = require('ajv')
const validate = new Ajv({ strict: true, allErrors: true }).compile(require('../plan.schema.json'))
const base = require('../examples/plan.valid.json')
const rights = { url: 'https://www.youtube.com/watch?v=l75qs341tWw', license: 'CC BY', author: '원작자', title: '영상', checkedAt: '2026-12-18T00:00:00Z', method: 'YouTube Data API', durationSec: 72 }
test('해외 계획은 Rights 필수, own은 빈칸 아닌 근거 필수', () => {
  const plan = { ...base, source: { kind: 'overseas', path: 'cut.mp4', durationSec: 72 }, overseas: { rights } }
  assert.equal(validate(plan), true, JSON.stringify(validate.errors))
  const missing = { ...plan }; delete missing.overseas
  assert.equal(validate(missing), false)
  for (const key of ['url', 'license', 'author', 'title', 'checkedAt', 'method']) { const changed = { ...rights }; delete changed[key]; assert.equal(validate({ ...plan, overseas: { rights: changed } }), false) }
  for (const note of [undefined, '', '  ']) assert.equal(validate({ ...plan, overseas: { rights: { ...rights, license: 'own', note } } }), false)
  assert.equal(validate({ ...plan, overseas: { rights: { ...rights, license: 'own', note: '직접 촬영' } } }), true)
  assert.equal(validate({ ...plan, overseas: { rights: { ...rights, license: 'youtube' } } }), false)
  assert.equal(validate({ ...base, overseas: { rights } }), false)
})
