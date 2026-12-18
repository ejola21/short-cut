const { test } = require('node:test')
const assert = require('node:assert/strict')
const Ajv = require('ajv')
const schema = require('../../../packages/schema/plan.schema.json')
const catalog = require('../../../packages/scenes/dist/catalog.json')
const { expandOverseas, overseasKeeps, overseasSpans } = require('../src/main/engine/overseas/expand.ts')
const { overseasMediaGraph, overseasSfx, readNarrationDurations } = require('../src/main/engine/overseas/media.ts')
const { validatePlan } = require('../src/main/engine/render/validate-plan.ts')
const rights = { url: 'https://example.com/video', license: 'CC BY', author: '바코드랩', title: '시험 원본', checkedAt: '2026-12-19', method: 'fixture' }
// Four verbatim upstream examples. Convert names only; all input times stay on the source clock.
function convert(raw) {
  const template = raw.style ?? (raw.layout === 'band' ? 'banung' : 'daesa')
  const lines = raw.subs.map((s, i) => ({ id: `l${i + 1}`, t0: s.t0, t1: s.t1, lang: 'en', original: s.text, who: s.who, ko: s.text }))
  for (const g of raw.big) lines.push({ id: `l${lines.length + 1}`, t0: g.t, t1: g.t + g.d, lang: 'en', original: g.text, who: g.who, ko: g.text, emphasis: { text: g.text, d: g.d, ...(g.sfx && { sfx: g.sfx }) } })
  const narration = raw.narr.map((n, i) => ({ t: n.t, text: n.text, voice: 'fixture', audio: `/fixture/n${i}.wav` }))
  return { rights, template, titleBand: raw.title, titleSec: raw.title_sec, keep: raw.keep, lines, narration,
    bgm: raw.bgm.replace('.mp3', ''), layout: ['banung', 'haeseol'].includes(template) ? 'square' : 'full', speakers: raw.speakers,
    sfx: raw.sfx, ...(raw.zoom && { zoom: raw.zoom }), ...(raw.duck !== undefined && { duck: raw.duck }) }
}
const durations = (p) => Object.fromEntries(p.narration.map((n) => [n.audio, 1.2]))
const make = (p) => ({ schemaVersion: 1, kind: 'reel', output: { width: 1080, height: 1920, fps: 30 }, seed: 0, source: { kind: 'overseas', path: 'source.mp4', durationSec: 40 }, overseas: p, items: [] })
for (let i = 1; i <= 4; i++) test(`스킬 예시 ${i}: 원본 시각·꾸밈·자막·음량·카탈로그`, () => {
  const raw = require(`./fixtures/overseas-plans/example-${i}.json`), p = convert(raw), audio = durations(p)
  const plan = make(p), check = new Ajv({ strict: false }).compile(schema)
  assert.ok(check(plan), JSON.stringify(check.errors))
  const expanded = expandOverseas(p, 40, audio)
  assert.equal(expanded.duration, p.keep.reduce((n, [a, b, speed = 1]) => n + (b - a) / speed, 0))
  assert.deepEqual(expanded, expandOverseas(p, 40, audio))
  assert.ok(expanded.items.every((item) => catalog.scenes.some((scene) => scene.id === item.sceneId)))
  assert.ok(catalog.sets.some((s) => s.id === `overseas-${p.template.replaceAll('_', '-')}`))
  assert.equal(expanded.mix.bgmLufs, p.template === 'haeseol' ? -27 : -21)
  assert.equal(expanded.mix.origLufs, p.template === 'haeseol' ? -20 : -17)
  assert.equal(expanded.mix.duck, p.duck ?? (p.template === 'haeseol' ? 0 : p.template === 'banung' ? .12 : 1))
  assert.ok(expanded.events.every((e) => e.t0 >= 0 && e.t1 <= expanded.duration))
  const validated = validatePlan(plan, catalog, { durationSec: 40, transcript: true, track: false, narrationDurations: audio })
  assert.deepEqual(validated.warnings, [])
  assert.equal(validated.plan.items.length, 1)
  if (p.keep.length === 2) {
    const t = 11.98 - 9.5 + 5.6 - .1
    assert.ok(expanded.events.some((e) => e.kind === 'dlg' && Math.abs(e.t0 - t) < 1e-8))
  }
  if (p.zoom) assert.equal(expanded.zoom[0].k, 1.45)
})
const basic = () => ({ rights, template: 'daesa', titleBand: ['첫 줄', '둘째 줄'], keep: [[2, 4, 2], [6, 10]], lines: [], narration: [], bgm: 'none', layout: 'full' })
test('구간 교차 자막은 잘라 이어 붙이며 배속·삭제 구간·경계가 일치한다', () => {
  const p = basic(), keeps = overseasKeeps(p, 10)
  assert.deepEqual(overseasSpans(keeps, 3, 7), [
    { t0: .5, t1: 1, sourceStart: 3, sourceEnd: 4, speed: 2 },
    { t0: 1, t1: 2, sourceStart: 6, sourceEnd: 7, speed: 1 },
  ])
  assert.deepEqual(overseasSpans(keeps, 4, 6), [])
  assert.throws(() => overseasKeeps({ ...p, keep: [[2, 4], [3, 5]] }, 10))
  assert.throws(() => overseasKeeps({ ...p, keep: [[2, 4, 0]] }, 10))
  assert.throws(() => expandOverseas({ ...p, lines: [{ t0: 2, t1: 3, ko: '' }] }, 10))
})
test('대사 선행 0.1초, 큰 한마디 동안 자막 숨김, 해설의 실제 길이와 등장 시각', () => {
  const p = { ...basic(), keep: [[0, 10]], lines: [{ id: 'l1', t0: 2, t1: 5, who: '아들', ko: '보통 자막', emphasis: { text: '큰 말', d: 1 } }],
    narration: [{ t: 6, text: '앞 문장/뒤 문장', voice: 'fixture', audio: 'n.wav' }] }
  const e = expandOverseas(p, 10, { 'n.wav': 2 })
  const big = e.events.find((e) => e.kind === 'big')
  assert.equal(big.t0, 1.9); assert.equal(big.t1, 3)
  assert.ok(e.events.filter((e) => e.kind !== 'big').every((e) => e.t1 <= big.t0 || e.t0 >= big.t1))
  assert.equal(e.events.find((e) => e.kind === 'narr').t0, 5.9)
  assert.throws(() => expandOverseas(p, 10), /해설 음성/)
  const h = expandOverseas({ ...p, template: 'haeseol' }, 10, { 'n.wav': 2 })
  assert.equal(h.events.find((e) => e.kind === 'narr').t0, 6.033)
})
test('해설+대사·정사각·1350 배치, 순간 확대와 음성 배속·음량·원음 끄기 그래프', () => {
  for (const layout of ['full', 'square', 'tall1350']) {
    const p = { ...basic(), layout, template: 'haeseol_daesa', zoom: [{ t0: 2.5, t1: 3.5 }], bgm: 'hon_bgm_3',
      narration: [{ t: 6, text: '해설', voice: 'fixture', audio: 'n.wav' }] }
    const e = expandOverseas(p, 10, { 'n.wav': 1 })
    assert.equal(e.items[0].params.titleSec, 3.6)
    const graph = overseasMediaGraph(p, 10, { 'n.wav': 1 }, true, { 'n.wav': 1 }, 2)
    assert.match(graph, /crop=iw\/1.45/); assert.match(graph, /atempo=2/)
    assert.match(graph, /loudnorm=I=-21/); assert.match(graph, /loudnorm=I=-17/)
    assert.match(graph, /adelay=1000:all=1/)
    assert.match(graph, /pad=1080:1920:0:547/)
    const off = overseasMediaGraph({ ...p, orig: 'off' }, 10, { 'n.wav': 1 }, true, { 'n.wav': 1 })
    assert.doesNotMatch(off, /\[0:a\]/)
    assert.ok(catalog.sets.some((s) => s.id === 'overseas-haeseol-daesa'))
  }
})
test('꾸밈 자동 효과음은 시작·이음·확대에만, 해설 꾸밈은 자동 효과음 없음', () => {
  const p = basic()
  assert.deepEqual(overseasSfx(p, 10).map((s) => s.name), ['ding', 'whoosh'])
  assert.deepEqual(overseasSfx({ ...p, template: 'haeseol' }, 10), [])
})
test('해설 파일은 현재 프로젝트 밖의 경로를 거부한다', async () => {
  await assert.rejects(readNarrationDurations({}, { narration: [{ audio: __filename }] }, require('node:os').tmpdir(), '/tmp', {}), /프로젝트의 해설/)
})
