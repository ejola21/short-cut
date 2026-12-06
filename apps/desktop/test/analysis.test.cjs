const assert = require('node:assert/strict')
const { execFileSync } = require('node:child_process')
const { mkdir, mkdtemp, readFile, rm, writeFile } = require('node:fs/promises')
const { tmpdir } = require('node:os')
const { join } = require('node:path')
const { setTimeout: delay } = require('node:timers/promises')
const { test } = require('node:test')
const { startEngine } = require('../src/main/engine/service.ts')
const { createNativeTools } = require('../src/main/engine/native-tools.ts')
const { isReadableFile, nativePaths } = require('../src/main/engine/paths.ts')
const { rmsCurve, withPcm, writePcm } = require('../src/main/engine/analysis/wav.ts')

async function fixture(t, options) {
  const directory = await mkdtemp(join(tmpdir(), 'shortcut-analysis-'))
  let engine
  t.after(async () => {
    await engine?.stop()
    await rm(directory, { recursive: true, force: true })
  })
  engine = await startEngine({ dataDirectory: directory, engineVersion: 'test', ...options })
  const call = (method, path, body) => engine.route({ method, url: new URL(path, 'http://localhost'), body })
  async function create(sourcePath) {
    const response = await call('POST', '/v1/projects', { kind: 'reel', ...(sourcePath && { sourcePath }) })
    assert.equal(response.status, 201)
    return response.body.id
  }
  const submit = (projectId, input) => call('POST', '/v1/jobs', { projectId, type: 'analyze', input })
  async function wait(jobId) {
    const deadline = performance.now() + 60_000
    while (performance.now() < deadline) {
      const { body } = await call('GET', `/v1/jobs/${jobId}`)
      if (body.status !== 'working') return body
      await delay(25)
    }
    assert.fail('분석 작업이 시간 안에 끝나지 않았습니다.')
  }
  return { directory, create, submit, wait }
}

test('분석 입력과 선행 파일을 작업 접수 전에 검증한다', async (t) => {
  const { directory, create, submit } = await fixture(t)
  const noSource = await create()
  await assert.rejects(submit(noSource, {}), { code: 'invalid_input', status: 400, message: /원본/ })
  const original = join(directory, 'source.wav')
  await writeFile(original, '')
  const project = await create(original)
  await assert.rejects(submit(project, { steps: ['silences'] }), { code: 'invalid_input', status: 400, message: /오디오/ })
  const analysis = join(directory, 'projects', project, 'analysis')
  await mkdir(analysis)
  await writeFile(join(analysis, 'audio.wav'), '')
  await assert.rejects(submit(project, { steps: ['transcribe'] }), { code: 'invalid_input', status: 400, message: /무음/ })
  await assert.rejects(submit(project, { steps: ['track'] }), { code: 'invalid_input', status: 400, message: /track/ })
  await assert.rejects(submit(project, { model: 'large' }), { code: 'invalid_input', status: 400 })
  await assert.rejects(submit(project, { cut: { enabled: 'false' } }), { code: 'invalid_input', status: 400 })
})

test('20 ms RMS 창은 PCM의 침묵과 음량을 구분한다', async (t) => {
  const directory = await mkdtemp(join(tmpdir(), 'shortcut-rms-'))
  t.after(() => rm(directory, { recursive: true, force: true }))
  const audio = join(directory, 'test.wav')
  const data = Buffer.alloc(321 * 2)
  data.writeInt16LE(16384, 320 * 2)
  await writePcm(audio, data)
  const rms = await withPcm(audio, (pcm) => rmsCurve(pcm, new AbortController().signal))
  assert.deepEqual(rms, [0, 0.5])
})

test('FFmpeg로 오디오를 추출하고 합성 WAV의 무음을 ±50 ms 안에서 찾는다', async (t) => {
  const resourcesDirectory = join(__dirname, '..', '..', '..')
  const { directory, create, submit, wait } = await fixture(t, { resourcesDirectory })
  const tools = createNativeTools(nativePaths(directory, resourcesDirectory))
  if ((await tools.status()).ffmpeg === 'missing') return t.skip('LGPL FFmpeg·FFprobe를 빌드하거나 실행 경로를 지정해 주세요.')
  const original = join(directory, '합성 음성.WAV')
  const samples = Buffer.alloc(3 * 16000 * 2)
  for (let sample = 0; sample < 3 * 16000; sample++) {
    const t = sample / 16000
    if (t < 0.5 || (t >= 1 && t < 1.6) || t >= 2.4) {
      samples.writeInt16LE(Math.round(16000 * Math.sin(2 * Math.PI * 440 * t)), sample * 2)
    }
  }
  await writePcm(original, samples)
  const project = await create(original)
  const job = await submit(project, { steps: ['silences', 'audio'] })
  assert.equal(job.status, 202)
  const done = await wait(job.body.id)
  assert.equal(done.status, 'completed', JSON.stringify(done.error))
  const analysis = join(directory, 'projects', project, 'analysis')
  const silences = JSON.parse(await readFile(join(analysis, 'silences.json'), 'utf8'))
  const expected = [[0.5, 1], [1.6, 2.4]]
  assert.equal(silences.length, expected.length)
  for (const [i, span] of silences.entries()) {
    assert.ok(Math.abs(span.start - expected[i][0]) <= 0.05, JSON.stringify(silences))
    assert.ok(Math.abs(span.end - expected[i][1]) <= 0.05, JSON.stringify(silences))
  }
  const metadata = JSON.parse(await readFile(join(analysis, 'analysis.json'), 'utf8'))
  assert.deepEqual(Object.keys(metadata.steps), ['audio', 'silences'])
  for (const value of Object.values(metadata.steps)) {
    assert.equal(value.jobId, job.body.id)
    assert.match(value.inputsHash, /^[a-f0-9]{64}$/)
  }
  const withoutAudio = join(directory, 'no-audio.mp4')
  await tools.ffmpeg(['-y', '-v', 'error', '-f', 'lavfi', '-i', 'color=s=32x32:d=0.1', '-c:v', 'mpeg4', withoutAudio], {
    cwd: directory, signal: new AbortController().signal, trackChild: () => () => {}, log: { error: assert.fail },
  })
  const video = await create(withoutAudio)
  const failed = await wait((await submit(video, { steps: ['audio'] })).body.id)
  assert.equal(failed.status, 'failed')
  assert.deepEqual(failed.error, { code: 'no_audio', message: '영상에 소리가 없어요', retryable: false })
})

test('모델이 없으면 받아쓰기 작업이 runtime_missing으로 끝난다', async (t) => {
  const { directory, create, submit, wait } = await fixture(t, { nativeEnvironment: {} })
  const original = join(directory, 'voice.wav')
  await writePcm(original, Buffer.alloc(16000 * 2))
  const project = await create(original)
  const analysis = join(directory, 'projects', project, 'analysis')
  await mkdir(analysis)
  await writePcm(join(analysis, 'audio.wav'), Buffer.alloc(16000 * 2))
  await writeFile(join(analysis, 'silences.json'), '[]')
  const started = await submit(project, { steps: ['transcribe'] })
  const done = await wait(started.body.id)
  assert.equal(done.status, 'failed')
  assert.equal(done.error.code, 'runtime_missing')
  assert.equal(done.error.retryable, true)
})

test('whisper-cli로 두 조각을 처리하고 프로젝트에 대본을 저장한다', async (t) => {
  const { directory, create, submit, wait } = await fixture(t)
  const paths = nativePaths(directory)
  if (!process.env.SHORTCUT_WHISPER || !await isReadableFile(paths.model('medium'))) {
    return t.skip('SHORTCUT_WHISPER와 medium 모델을 지정하면 실제 받아쓰기를 시험합니다.')
  }
  const original = join(directory, 'voice.wav')
  const samples = Buffer.alloc(16000 * 5 * 2)
  for (let sample = 0; sample < samples.length / 2; sample++) {
    const seconds = sample / 16000
    if (seconds < 2 || seconds > 3) {
      samples.writeInt16LE(Math.round(12000 * Math.sin(2 * Math.PI * 290 * seconds)), sample * 2)
    }
  }
  await writePcm(original, samples)
  const project = await create(original)
  const analysis = join(directory, 'projects', project, 'analysis')
  await mkdir(analysis)
  await writePcm(join(analysis, 'audio.wav'), samples)
  await writeFile(join(analysis, 'silences.json'), JSON.stringify([{ start: 2, end: 3 }]))
  const started = await submit(project, { steps: ['transcribe'] })
  const done = await wait(started.body.id)
  assert.equal(done.status, 'completed', JSON.stringify(done.error))
  const job = join(directory, 'projects', project, 'jobs', started.body.id)
  for (const index of [0, 1]) {
    const output = JSON.parse(await readFile(join(job, `chunk-${index}.json`), 'utf8'))
    assert.ok(Array.isArray(output.transcription))
  }
  const Ajv = require('ajv')
  const validate = new Ajv().compile(require('../../../packages/schema/transcript.schema.json'))
  const transcript = JSON.parse(await readFile(join(analysis, 'transcript.source.json'), 'utf8'))
  assert.ok(validate(transcript), JSON.stringify(validate.errors))
  assert.equal(transcript.durationSec, 5)
  assert.equal(transcript.model, 'medium')

  await writePcm(join(analysis, 'audio.wav'), Buffer.alloc(16000 * 2))
  await writeFile(join(analysis, 'silences.json'), JSON.stringify([{ start: 0, end: 1 }]))
  const silent = await wait((await submit(project, { steps: ['transcribe'] })).body.id)
  assert.equal(silent.status, 'completed')
  assert.equal(silent.progress.message, '말소리를 찾지 못했어요')
  const empty = JSON.parse(await readFile(join(analysis, 'transcript.source.json'), 'utf8'))
  assert.ok(validate(empty), JSON.stringify(validate.errors))
  assert.deepEqual(empty.segments, [])
})

test('실제 도구가 섞인 한국어와 영어 음성을 각각 원어로 받아쓴다', async (t) => {
  const resourcesDirectory = join(__dirname, '..', '..', '..')
  const { directory, create, submit, wait } = await fixture(t, { resourcesDirectory })
  const paths = nativePaths(directory, resourcesDirectory)
  const tools = createNativeTools(paths)
  if (process.platform !== 'darwin' || !process.env.SHORTCUT_WHISPER ||
      (await tools.status()).ffmpeg === 'missing' || !await isReadableFile(paths.model('medium'))) {
    return t.skip('macOS 음성 합성과 실제 받아쓰기 도구·medium 모델이 필요합니다.')
  }
  const voices = execFileSync('/usr/bin/say', ['-v', '?'], { encoding: 'utf8' })
  if (!/^Yuna\s/m.test(voices) || !/^Samantha\s/m.test(voices)) return t.skip('Yuna와 Samantha 음성이 필요합니다.')
  const ctx = { cwd: directory, signal: t.signal, trackChild: () => () => {}, log: { info() {}, error() {} } }
  for (const [name, voice, text] of [
    ['ko', 'Yuna', '오늘은 짧은 대화를 함께 연습할 거예요.'],
    ['en', 'Samantha', 'The library closes at seven on Fridays.'],
  ]) execFileSync('/usr/bin/say', ['-v', voice, '-r', '150', '-o', join(directory, `${name}.aiff`), text])
  const original = join(directory, 'mixed.wav')
  await tools.ffmpeg(['-v', 'error', '-i', 'ko.aiff', '-f', 'lavfi', '-i', 'anullsrc=r=16000:cl=mono:d=0.8',
    '-i', 'en.aiff', '-filter_complex', '[0:a]aresample=16000[ko];[2:a]aresample=16000[en];[ko][1:a][en]concat=n=3:v=0:a=1',
    '-ac', '1', '-ar', '16000', '-c:a', 'pcm_s16le', original], ctx)
  const project = await create(original)
  const started = await submit(project, { steps: ['audio', 'silences', 'transcribe'] })
  const done = await wait(started.body.id)
  assert.equal(done.status, 'completed', JSON.stringify(done.error))
  const transcript = JSON.parse(await readFile(join(directory, 'projects', project, 'analysis', 'transcript.source.json'), 'utf8'))
  assert.deepEqual(transcript.segments.map(({ language }) => language), ['ko', 'en'])
  assert.match(transcript.segments[0].text, /대화/u)
  assert.match(transcript.segments[1].text, /library closes at (?:seven|7) on Fridays/i)
})

test('수동 컷으로 프레임 번호, 톤, 대본과 영상 길이를 한 프레임 안에 맞춘다', async (t) => {
  const resourcesDirectory = join(__dirname, '..', '..', '..')
  const { directory, create, submit, wait } = await fixture(t, { resourcesDirectory })
  const tools = createNativeTools(nativePaths(directory, resourcesDirectory))
  if (process.platform !== 'darwin' || (await tools.status()).ffmpeg === 'missing') {
    return t.skip('macOS VideoToolbox와 LGPL FFmpeg가 있어야 영상 검증을 실행합니다.')
  }
  const ctx = { cwd: directory, signal: new AbortController().signal, trackChild: () => () => {}, log: { error: assert.fail } }
  const width = 160
  const height = 90
  const fps = 30
  const pixels = width * height
  const raw = join(directory, 'frames.gray')
  const source = join(directory, 'source.mkv')
  const frames = Buffer.alloc(120 * pixels, 32)
  for (let index = 0; index < 120; index++) {
    for (let bit = 0; bit < 7; bit++) {
      if (!((index >> bit) & 1)) continue
      for (let y = 4; y < 20; y++) frames.fill(230, index * pixels + y * width + bit * 16 + 4, index * pixels + y * width + bit * 16 + 16)
    }
  }
  await writeFile(raw, frames)
  await tools.ffmpeg(['-y', '-v', 'error', '-f', 'rawvideo', '-pixel_format', 'gray', '-video_size', '160x90',
    '-framerate', '30', '-i', raw, '-f', 'lavfi', '-i',
    'aevalsrc=sin(2*PI*if(lt(t\\,2)\\,440\\,880)*t):s=48000:d=4',
    '-c:v', 'ffv1', '-c:a', 'pcm_s16le', source], ctx)
  const project = await create(source)
  const analysis = join(directory, 'projects', project, 'analysis')
  await mkdir(analysis)
  const words = [
    { text: '하나', start: 0.5, end: 0.7, p: 1 },
    { text: '앞 경계', start: 0.9, end: 1.3, p: 1 },
    { text: '제거', start: 1.5, end: 1.8, p: 1 },
    { text: '뒤 경계', start: 1.8, end: 2.2, p: 1 },
    { text: '둘', start: 2.5, end: 2.7, p: 1 },
  ]
  const transcript = { schemaVersion: 1, language: 'ko', model: 'small', durationSec: 4,
    segments: [{ id: 's0', start: 0.5, end: 2.7, text: '', words }] }
  await writeFile(join(analysis, 'transcript.source.json'), JSON.stringify(transcript))
  const list = {
    schemaVersion: 1, sourceDurationSec: 4, keeps: [{ start: 0, end: 1 }, { start: 2, end: 4 }],
    cuts: [{ start: 1, end: 2, reason: 'manual', detail: '가운데 구간 제거' }], params: {}, outputDurationSec: 3,
  }
  const input = { steps: ['apply_cuts'], cutListOverride: list }
  await assert.rejects(submit(project, { ...input, cutListOverride: { ...list, outputDurationSec: 2 } }), {
    code: 'invalid_input', status: 400,
  })
  const done = await wait((await submit(project, input)).body.id)
  assert.equal(done.status, 'completed', JSON.stringify(done.error))
  assert.deepEqual(done.artifacts.map(({ label }) => label).sort(), ['대본', '컷 목록', '컷편집 영상'])
  assert.deepEqual(JSON.parse(await readFile(join(analysis, 'cutlist.json'), 'utf8')), list)
  const cut = join(analysis, 'cut.mp4')
  const cutFrames = join(directory, 'output.gray')
  const cutTone = join(directory, 'output.pcm')
  await tools.ffmpeg(['-y', '-v', 'error', '-i', cut, '-pix_fmt', 'gray', '-f', 'rawvideo', cutFrames,
    '-vn', '-ac', '1', '-ar', '48000', '-f', 's16le', cutTone], ctx)
  const decoded = await readFile(cutFrames)
  const durationError = Math.abs(decoded.length / pixels / fps - list.outputDurationSec)
  assert.ok(durationError <= 1 / fps)
  const actual = JSON.parse(await readFile(join(analysis, 'transcript.json'), 'utf8'))
  const starts = new Map()
  for (let offset = 0; offset < decoded.length; offset += pixels) {
    let original = 0
    for (let bit = 0; bit < 7; bit++) {
      if (decoded[offset + width * 10 + 8 + bit * 16] > 128) original |= 1 << bit
    }
    starts.set(original, offset / pixels / fps)
  }
  assert.equal(starts.has(45), false)
  assert.equal(decoded.length / pixels, 90)
  assert.equal(actual.segments[0].language, 'ko')
  const remapped = actual.segments[0].words
  assert.deepEqual(remapped.map(({ text }) => text), ['하나', '앞 경계', '뒤 경계', '둘'])
  let maxError = 0
  for (const [word, original] of [[remapped[0], 15], [remapped[1], 27], [remapped[2], 60], [remapped[3], 75]]) {
    assert.ok(starts.has(original), `누락된 원본 프레임 ${original}`)
    maxError = Math.max(maxError, Math.abs(word.start - starts.get(original)))
  }
  assert.ok(maxError <= 1 / fps)
  assert.ok(Math.abs(remapped[1].end - 1) < 1e-7)
  const pcm = await readFile(cutTone)
  function toneAt(seconds) {
    const start = Math.round(seconds * 48000) * 2
    let rises = 0
    for (let i = start + 2; i < start + 9600; i += 2) {
      if (pcm.readInt16LE(i - 2) < 0 && pcm.readInt16LE(i) >= 0) rises++
    }
    return rises * 10
  }
  assert.ok(Math.abs(toneAt(0.7) - 440) < 25)
  assert.ok(Math.abs(toneAt(1.45) - 880) < 25)
  t.diagnostic(`프레임 120 → ${decoded.length / pixels}, 단어 시작 최대 오차 ${(maxError * 1000).toFixed(3)} ms, 길이 오차 ${(durationError * 1000).toFixed(3)} ms`)

  const rotatedSource = join(directory, 'rotated.mov')
  await tools.ffmpeg(['-y', '-v', 'error', '-display_rotation', '-90', '-i', cut, '-c', 'copy', rotatedSource], ctx)
  const rotatedProject = await create(rotatedSource)
  const rotatedAnalysis = join(directory, 'projects', rotatedProject, 'analysis')
  await mkdir(rotatedAnalysis)
  await writeFile(join(rotatedAnalysis, 'transcript.source.json'), JSON.stringify(actual))
  const rotated = await wait((await submit(rotatedProject, { steps: ['apply_cuts'], cut: { enabled: false } })).body.id)
  assert.equal(rotated.status, 'completed', JSON.stringify(rotated.error))
  const rotatedOutput = join(rotatedAnalysis, 'cut.mp4')
  const probe = await tools.ffprobe(['-v', 'error', '-show_streams', '-of', 'json', rotatedOutput], ctx)
  const output = JSON.parse(probe.stdout)
  assert.equal(output.streams.length, 2)
  const [video, audio] = output.streams
  assert.equal(video.codec_name, 'h264')
  assert.equal(video.width, 90)
  assert.equal(video.height, 160)
  assert.equal(video.avg_frame_rate, '30/1')
  assert.ok(!video.side_data_list?.some((item) => item.side_data_type === 'Display Matrix'))
  assert.equal(audio.codec_name, 'aac')
  const bytes = await readFile(rotatedOutput)
  const moov = bytes.indexOf('moov')
  assert.ok(moov > 0 && moov < bytes.indexOf('mdat'))

})
