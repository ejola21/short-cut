const assert = require('node:assert/strict')
const { mkdtemp, readFile, rm, writeFile } = require('node:fs/promises')
const { tmpdir } = require('node:os')
const { join } = require('node:path')
const { setTimeout: delay } = require('node:timers/promises')
const { test } = require('node:test')
const { startEngine } = require('../src/main/engine/service.ts')
const { createNativeTools } = require('../src/main/engine/native-tools.ts')
const { nativePaths } = require('../src/main/engine/paths.ts')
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
    for (let attempt = 0; attempt < 400; attempt++) {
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
