const assert = require('node:assert/strict')
const { test } = require('node:test')
const { chunkAudio, correctWordEnds, parseWhisper } = require('../src/main/engine/analysis/transcribe.ts')

test('whisper JSON에서 특수 토큰을 빼고 단어 확률과 원본 시각을 계산한다', () => {
  const chunk = { start: 32000, end: 48000 }
  const data = {
    transcription: [
      { text: '', offsets: { from: 0, to: 0 }, tokens: [{ text: '[_BEG_]', p: 0.01 }] },
      { text: ' 오늘은', offsets: { from: 100, to: 450 }, tokens: [{ text: ' 오늘', p: 0.8 }, { text: '은', p: 1 }] },
      { text: ' 쉽습니다.', offsets: { from: 520, to: 1200 }, tokens: [{ text: ' 쉽습니다.', p: 0.7 }, { text: '[_TT_90]', p: 0.01 }] },
    ],
  }
  assert.deepEqual(parseWhisper(data, chunk, 's0'), {
    id: 's0', start: 2.1, end: 3, text: '오늘은 쉽습니다.',
    words: [{ start: 2.1, end: 2.45, text: '오늘은', p: 0.9 }, { start: 2.52, end: 3, text: '쉽습니다.', p: 0.7 }],
  })
  assert.equal(parseWhisper({ transcription: [] }, chunk, 's0'), undefined)
})

test('조각을 충분한 무음에서 나누고 최대 12초를 넘기지 않는다', () => {
  assert.deepEqual(chunkAudio(32 * 16000, [{ start: 4, end: 5 }, { start: 5, end: 5.1 }]), [
    { start: 0, end: 72000 }, { start: 72000, end: 264000 },
    { start: 264000, end: 456000 }, { start: 456000, end: 512000 },
  ])
  assert.deepEqual(chunkAudio(15 * 16000, [{ start: 0, end: 15 }]), [])
})

test('RMS는 6 dB 기준과 다음 단어 시작을 적용하고 50 ms 미만 보정을 피한다', () => {
  const first = { start: 0, end: 0.24, text: '오늘', p: 0.9 }
  const second = { start: 0.3, end: 0.48, text: '내일', p: 0.8 }
  const transcript = {
    schemaVersion: 1, language: 'ko', model: 'small', durationSec: 0.5,
    segments: [
      { id: 's0', start: 0, end: 0.24, text: '오늘', words: [first] },
      { id: 's1', start: 0.3, end: 0.48, text: '내일', words: [second] },
    ],
  }
  const rms = Array(25).fill(0.01)
  rms[4] = 0.03
  rms[9] = 0.015
  rms[15] = 0.03
  rms[16] = 0.03
  const corrected = correctWordEnds(transcript, rms)
  assert.deepEqual(corrected.segments[0].words, [{ ...first, end: 0.1 }])
  assert.equal(corrected.segments[0].end, 0.1)
  assert.deepEqual(corrected.segments[1].words, [second])
  assert.equal(transcript.segments[0].end, 0.24)
})
