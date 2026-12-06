const assert = require('node:assert/strict')
const { test } = require('node:test')
const Ajv = require('ajv')
const schema = require('../../../packages/schema/cutlist.schema.json')
const { planCuts, planCutResult, validPartition } = require('../src/main/engine/analysis/plan-cuts.ts')

function transcript(ranges, durationSec = 5) {
  return {
    schemaVersion: 1, language: 'ko', model: 'small', durationSec,
    segments: ranges.map(([start, end, text], i) => ({
      id: `s${i}`, start, end, text, words: [{ start, end, text, p: 1 }],
    })),
  }
}
const plan = (ranges, silences = [], params, duration) => planCuts(transcript(ranges, duration), silences, params)
const reason = (list, code) => list.cuts.filter((cut) => cut.reason === code)

test('긴 침묵은 양쪽 0.2초를 남기고 단어 사이에서만 자른다', () => {
  const list = plan([[0, 1, '시작'], [3, 5, '마침']], [{ start: 0.5, end: 3.5 }])
  assert.deepEqual(reason(list, 'silence').map(({ start, end }) => [start, end]), [[1.2, 2.8]])
  assert.equal(reason(plan([[0, 1, '시작'], [1.6, 5, '마침']], [{ start: 1, end: 1.6 }]), 'silence').length, 0)
  assert.equal(reason(plan([[0, 1, '시작'], [3, 5, '마침']]), 'silence').length, 0)
})

test('앞뒤 침묵은 여백을 남기고 발화가 가장자리에 가까우면 유지한다', () => {
  assert.deepEqual(reason(plan([[1, 4, '이야기']]), 'lead_trail').map(({ start, end }) => [start, end]), [[0, 0.7], [4.5, 5]])
  assert.equal(reason(plan([[0.3, 4.6, '이야기']]), 'lead_trail').length, 0)
})

test('목록의 짧은 군말만 제거한다', () => {
  const result = plan([[0, 0.5, '시작'], [1, 1.5, '음,'], [2, 2.6, '어'], [3, 3.1, '네'], [4, 5, '마침']])
  assert.deepEqual(reason(result, 'filler').map(({ start, end }) => [start, end]), [[1, 1.5]])
})

test('다시 말하기는 글자 유사도가 높으며 문장 수·시간 제한 안에 있는 마지막 시도까지 자른다', () => {
  const sentences = [[0, 1, '오늘은 날씨가 맑아요.'], [2, 3, '오늘은 날씨가 맑네요!'], [4, 5, '오늘은 날씨가 맑아요.']]
  const retained = reason(plan(sentences), 'retake')
  assert.equal(retained[0].start, 0)
  assert.equal(retained.at(-1).end, 4)
  assert.equal(reason(plan([[0, 1, '사과'], [2, 3, '연필']]), 'retake').length, 0)
  assert.equal(reason(plan([sentences[0], [41, 42, sentences[0][2]]], [], undefined, 45), 'retake').length, 0)
  assert.equal(reason(plan([sentences[0], [2, 3, '중간'], sentences[2]], [], { retakeLookahead: 1 }), 'retake').length, 0)
})

test('다시 찍기 신호어만 있는 문장을 자르고 이어 말하면 유지한다', () => {
  const result = plan([[0, 1, '첫 문장'], [1, 2, '다시!'], [2, 5, '다시 말씀드릴게요.']])
  assert.deepEqual(reason(result, 'retake').map(({ start, end }) => [start, end]), [[1, 2]])
})

test('0.25초 미만으로 고립된 구간을 제거하고 기준 길이는 유지한다', () => {
  const result = plan([[0, 1, '첫 문장'], [1, 1.5, '음'], [1.7, 2, '아'], [2.25, 2.5, '어'], [3, 5, '마지막']])
  assert.deepEqual(reason(result, 'silence').map(({ start, end }) => [start, end]), [[1.5, 1.7]])
  assert.ok(result.keeps.some(({ start, end }) => start === 2 && end === 2.25))
})

test('컷 결과는 스키마와 정확한 구간 분할을 만족하며 침묵뿐이거나 모두 잘릴 때 전체를 남긴다', () => {
  const input = transcript([[0.9, 1.2, '음'], [2.5, 3, '시작'], [4, 4.5, '마침']])
  const result = planCuts(input, [{ start: 3, end: 4 }])
  const validate = new Ajv().compile(schema)
  assert.ok(validate(result), JSON.stringify(validate.errors))
  assert.ok(validPartition(result))
  assert.equal(validPartition({ ...result, keeps: [{ start: 0, end: 5 }] }), false)
  assert.ok(result.cuts.every((cut) => /[가-힣]/.test(cut.detail)))
  assert.deepEqual(plan([], [{ start: 0, end: 5 }]).keeps, [{ start: 0, end: 5 }])
  const all = planCutResult(transcript([[0, 0.2, '음']], 0.2), [])
  assert.ok(all.keptWholeSource)
  assert.deepEqual(all.cutlist.keeps, [{ start: 0, end: 0.2 }])
})

test('유지 구간을 둘 다 걸친 단어는 더 긴 교집합에 남기고 동률이면 앞쪽을 택한다', () => {
  const { remapTranscript } = require('../src/main/engine/analysis/cut-video.ts')
  const source = transcript([[0.5, 2.5, '동률'], [0.7, 2.8, '뒤쪽']])
  const cutlist = {
    keeps: [{ start: 0, end: 1 }, { start: 2, end: 5 }], outputDurationSec: 4,
  }
  const result = remapTranscript(source, cutlist)
  assert.deepEqual(result.segments.map(({ start, end }) => [start, Math.round(end * 100) / 100]), [[0.5, 1], [1, 1.8]])
})

test('가변 FPS 영상은 평균을 반올림하고 60으로 제한한다', async () => {
  const { probeVideo } = require('../src/main/engine/analysis/cut-video.ts')
  const tools = {
    ffprobe: async () => ({ stdout: JSON.stringify({
      streams: [{ width: 1920, height: 1080, r_frame_rate: '120/1', avg_frame_rate: '10003/100', bit_rate: '20000000' }],
      format: { duration: '5' },
    }) }),
  }
  const result = await probeVideo(tools, 'source.mov', {})
  assert.equal(result.fps, 60)
  assert.equal(result.fpsExpression, '60')
  assert.equal(result.bitrate, 20000000)
})
