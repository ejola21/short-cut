const assert = require('node:assert/strict')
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

test('whisper-cli 한 번으로 두 조각을 처리하고 프로젝트에 대본을 저장한다', async (t) => {
  const { directory, create, submit, wait } = await fixture(t)
  const paths = nativePaths(directory)
  if (!process.env.SHORTCUT_WHISPER || !await isReadableFile(paths.model('small'))) {
    return t.skip('SHORTCUT_WHISPER와 small 모델을 지정하면 실제 받아쓰기를 시험합니다.')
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

  await writePcm(join(analysis, 'audio.wav'), Buffer.alloc(16000 * 2))
  await writeFile(join(analysis, 'silences.json'), JSON.stringify([{ start: 0, end: 1 }]))
  const silent = await wait((await submit(project, { steps: ['transcribe'] })).body.id)
  assert.equal(silent.status, 'completed')
  assert.equal(silent.progress.message, '말소리를 찾지 못했어요')
  const empty = JSON.parse(await readFile(join(analysis, 'transcript.source.json'), 'utf8'))
  assert.ok(validate(empty), JSON.stringify(validate.errors))
  assert.deepEqual(empty.segments, [])
})
