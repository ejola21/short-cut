const assert = require('node:assert/strict')
const { test } = require('node:test')
const { chunkAudio, cleanTranscript, collectWhisperLanguage, correctWordEnds, mergeShortChunks, parseWhisper, splitMergedSegment } = require('../src/main/engine/analysis/transcribe.ts')

test('whisper JSON에서 특수 토큰을 빼고 단어 확률과 원본 시각을 계산한다', () => {
  const chunk = { start: 32000, end: 48000 }
  const data = {
    transcription: [
      { text: '', offsets: { from: 0, to: 0 }, tokens: [{ text: '[_BEG_]', p: 0.01 }] },
      { text: ' 오늘은', offsets: { from: 100, to: 450 }, tokens: [{ text: ' 오늘', p: 0.8 }, { text: '은', p: 1 }] },
      { text: ' 쉽습니다.', offsets: { from: 520, to: 1200 }, tokens: [{ text: ' 쉽습니다.', p: 0.7 }, { text: '[_TT_90]', p: 0.01 }] },
    ],
  }
  assert.deepEqual(parseWhisper(data, chunk, 's0', 'ko'), {
    id: 's0', language: 'ko', start: 2.1, end: 3, text: '오늘은 쉽습니다.',
    words: [{ start: 2.1, end: 2.45, text: '오늘은', p: 0.9 }, { start: 2.52, end: 3, text: '쉽습니다.', p: 0.7 }],
  })
  assert.equal(parseWhisper({ transcription: [] }, chunk, 's0', 'ko'), undefined)
})

test('감지 결과에서 한국어와 영어 확률만 비교하고 동점은 한국어를 선택한다', () => {
  const choices = []
  for (const line of [
    'whisper_full_with_state: auto-detected language: de (p = 0.6)',
    'shortcut_languages: ko=0.030000 en=0.240000',
    'whisper_full_with_state: auto-detected language: ja (p = 0.8)',
    'shortcut_languages: ko=0.140000 en=0.030000',
    'whisper_full_with_state: auto-detected language: en (p = 0.4)',
    'shortcut_languages: ko=0.400000 en=0.400000',
    'whisper_full_with_state: auto-detected language: en (p = 0.9)',
    'whisper_full_with_state: auto-detected language: de (p = 0.9)',
  ]) collectWhisperLanguage(line, choices)
  assert.deepEqual(choices, ['en', 'ko', 'ko', 'en', undefined])
})

test('영어 대본에 언어를 저장하고 무음 표식을 제거한다', () => {
  const chunk = { start: 0, end: 16000 }
  const blank = { text: ' [BLANK_AUDIO]', offsets: { from: 0, to: 100 }, tokens: [] }
  assert.equal(parseWhisper({ transcription: [blank] }, chunk, 's0', 'en'), undefined)
  const speech = { text: ' Hello!', offsets: { from: 150, to: 450 }, tokens: [{ text: 'Hello!', p: 0.9 }] }
  const segment = parseWhisper({ transcription: [blank, speech] }, chunk, 's0', 'en')
  assert.deepEqual([segment.language, segment.text, segment.words.length], ['en', 'Hello!', 1])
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

test('70% 무음인 양끝과 낮은 확률 단어만 지우고 발화 중의 높은 확률은 남긴다', () => {
  const words = [
    { start: 0, end: 0.1, p: 0.9, text: '앞' },
    { start: 0.2, end: 0.29, p: 0.9, text: '첫째' },
    { start: 0.3, end: 0.4, p: 0.49, text: '오인식' },
    { start: 0.4, end: 0.51, p: 0.5, text: '둘째' },
    { start: 0.62, end: 0.75, p: 0.9, text: '셋째' },
    { start: 0.8, end: 0.98, p: 0.9, text: '뒤' },
  ]
  const rms = Array.from({ length: 50 }, (_, i) => (i >= 10 && i <= 14 || i >= 31 && i <= 36) ? 0.03 : 0.01)
  const transcript = { schemaVersion: 1, language: 'ko', model: 'small', durationSec: 1,
    segments: [{ id: 's0', start: 0, end: 0.98, text: words.map((word) => word.text).join(' '), words }] }
  const [{ text, start }] = cleanTranscript(transcript, rms).segments
  assert.equal(text, '첫째 둘째 셋째')
  assert.equal(start, 0.2)
})

test('마지막 1.5초의 방송 인사는 지우고 뉴스가 들어간 실제 문장은 그대로 둔다', () => {
  const segment = (id, text, start) => ({ id, text, start, end: start + 0.2,
    words: [{ text, start, end: start + 0.2, p: 0.95 }] })
  const news = segment('s0', '동네 뉴스에서 도서관을 소개했어요.', 0.5)
  const signoff = segment('s1', 'KNN 뉴스 이서준입니다.', 3)
  const rms = Array.from({ length: 200 }, (_, i) => i % 4 === 0 ? 0.01 : 0.03)
  const transcript = { schemaVersion: 1, language: 'ko', model: 'small', durationSec: 4, segments: [news, signoff] }
  assert.deepEqual(cleanTranscript(transcript, rms).segments.map(({ text }) => text), [news.text])
})

test('짧은 조각은 실제 침묵 길이가 0.6초 미만이면 뒤와 합치고 아니면 앞과 합친다', () => {
  const rate = 16000
  const chunk = (start, end) => ({ start: start * rate, end: end * rate })
  const input = [chunk(0, 3), chunk(3, 4), chunk(4, 7)]
  assert.deepEqual(mergeShortChunks(input, [{ start: 3.8, end: 4.2 }]), [
    chunk(0, 3), { ...chunk(3, 7), joined: true },
  ])
  assert.deepEqual(mergeShortChunks(input, [{ start: 3.7, end: 4.3 }]), [
    { ...chunk(0, 4), joined: true }, chunk(4, 7),
  ])
  assert.deepEqual(input, [chunk(0, 3), chunk(3, 4), chunk(4, 7)])
})

test('두 방향이 12초를 넘기면 짧은 조각을 남기고 정확히 1.5초인 조각도 남긴다', () => {
  const rate = 16000
  const a = [{ start: 0, end: 12 * rate }, { start: 12 * rate, end: 13 * rate },
    { start: 13 * rate, end: 25 * rate }]
  const b = [{ start: 0, end: 1.5 * rate }, { start: 1.5 * rate, end: 3 * rate }]
  assert.deepEqual(mergeShortChunks(a, []), a)
  assert.deepEqual(mergeShortChunks(b, []), b)
})

test('합친 음성에서도 문장마다 원래 단어 시각과 선택된 언어를 보존한다', () => {
  const words = [
    { start: 1, end: 1.3, text: '준비해요.”', p: 0.9 },
    { start: 1.5, end: 1.7, text: '다시', p: 0.9 },
    { start: 1.7, end: 2, text: '시작할게요.', p: 0.9 },
  ]
  const segment = { id: 's3', language: 'ko', start: 1, end: 2, text: '', words }
  const parts = splitMergedSegment(segment, 3)
  assert.deepEqual(parts.map(({ id, language, start, end, text }) => [id, language, start, end, text]), [
    ['s3', 'ko', 1, 1.3, '준비해요.”'], ['s4', 'ko', 1.5, 2, '다시 시작할게요.'],
  ])
  assert.deepEqual(parts.flatMap((part) => part.words), words)
})
