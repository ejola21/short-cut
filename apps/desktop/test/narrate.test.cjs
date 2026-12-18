const { test } = require('node:test')
const assert = require('node:assert/strict')
const { mkdtemp, mkdir, readFile, writeFile, rm, access } = require('node:fs/promises')
const { join } = require('node:path')
const { tmpdir } = require('node:os')
const { narrateHandler, narrationGaps, nearestNarrationTime } = require('../src/main/engine/overseas/narrate-job.ts')
const { voiceGenerator, waveDuration, listVoices, alibabaVoice } = require('../src/main/engine/overseas/voices.ts')
const { enginePaths, nativePaths, isReadableFile } = require('../src/main/engine/paths.ts')
const { createNativeTools } = require('../src/main/engine/native-tools.ts')
const { Store } = require('../src/main/engine/store.ts')
const { JobQueue } = require('../src/main/engine/queue.ts')
const { createRouter } = require('../src/main/engine/router.ts')
const { writeJson } = require('../src/main/engine/files.ts')
const { rightsFile } = require('../src/main/engine/overseas/rights.ts')
const { composeCredentials } = require('../src/main/engine/compose/credentials.ts')
const { createDesktopSettings } = require('../src/main/engine/settings-ui.ts')
const fixture = require('./fixtures/overseas/english-sparse.json')
const ctx = () => ({ signal: AbortSignal.timeout(5000), trackChild: () => () => {}, log: { info() {}, error() {} } })
const request = (method, path, body) => ({ method, url: new URL('http://local' + path), body })
const own = { allowed: true, rights: { license: 'own', note: '직접 촬영', url: '', author: '나', title: '원본', checkedAt: '2026-12-18T00:00:00Z', method: 'user' } }
function wav(duration, rate = 48000) {
  const data = Buffer.alloc(Math.round(duration * rate) * 2), h = Buffer.alloc(44)
  h.write('RIFF'); h.writeUInt32LE(36 + data.length, 4); h.write('WAVEfmt ', 8); h.writeUInt32LE(16, 16)
  h.writeUInt16LE(1, 20); h.writeUInt16LE(1, 22); h.writeUInt32LE(rate, 24); h.writeUInt32LE(rate * 2, 28)
  h.writeUInt16LE(2, 32); h.writeUInt16LE(16, 34); h.write('data', 36); h.writeUInt32LE(data.length, 40)
  return Buffer.concat([h, data])
}
async function temp(t) { const dir = await mkdtemp(join(tmpdir(), 'narrate-')); t.after(() => rm(dir, { recursive: true, force: true })); return dir }
async function finish(store, id) {
  for (let i = 0; i < 500; i++) { const job = store.getJob(id); if (!['working', 'input_required'].includes(job.status)) return job; await new Promise((r) => setTimeout(r, 5)) }
  throw Error('timeout')
}
function fakeVoices(duration = 2) {
  const builtinCalls = [], ffmpegCalls = []
  return { builtinCalls, ffmpegCalls,
    builtin: async (text, voice, target, context) => {
      context.signal.throwIfAborted(); builtinCalls.push({ text, voice, target })
      await writeFile(target, wav(typeof duration === 'function' ? duration(text) : duration))
    },
    tools: { ffmpeg: async (args, context) => {
      context.signal.throwIfAborted(); ffmpegCalls.push({ args, cwd: context.cwd })
      assert.match(context.cwd, /^[\x20-\x7e]+$/)
      assert.ok(args.every((arg) => /^[\x20-\x7e]*$/.test(arg)))
      assert.ok(args.includes('48000')); assert.ok(args.includes('pcm_s16le'))
      // Decode all bytes rather than trusting the source WAV data size, like -ignore_length.
      const bytes = await readFile(args[args.indexOf('-i') + 1])
      await writeFile(args.at(-1), wav((bytes.length - 44) / 2 / bytes.readUInt32LE(24)))
      return { stdout: '', stderr: '' }
    } },
  }
}
async function setup(t, narration, options = {}) {
  t.mock.method(globalThis, 'fetch', () => assert.fail('unexpected external network'))
  const paths = enginePaths(await temp(t)), store = await Store.load(paths)
  const project = await store.createProject({ kind: 'reel', flow: 'overseas' })
  const fake = fakeVoices(options.duration ?? 2)
  const dependencies = { builtin: fake.builtin, platform: 'darwin', ...options.dependencies }
  const handler = narrateHandler(paths, fake.tools, dependencies, options.config)
  const queue = new JobQueue(store, { handlers: [handler] }); t.after(() => queue.stop())
  const route = createRouter(store, queue, 'test', async () => ({}))
  await writeJson(rightsFile(paths, project.id), own)
  await mkdir(paths.project(project.id).analysis)
  await writeJson(paths.analysisFile(project.id, 'transcript.source.json'), fixture.transcript)
  await writeJson(paths.project(project.id).analysisInfo, { schemaVersion: 1, silences: fixture.silences })
  const scriptFile = join(paths.project(project.id).directory, 'overseas-script.json')
  await writeFile(scriptFile, JSON.stringify({ ...fixture.script, narration }))
  const start = () => route(request('POST', `/v1/projects/${project.id}/narrate`, {}))
  async function run() {
    const before = performance.now(), response = await start()
    assert.equal(response.status, 202); assert.ok(performance.now() - before < 2000)
    const job = await finish(store, response.body.jobId)
    assert.equal(job.status, 'completed', JSON.stringify(job.error))
    return { job, result: (await route(request('GET', `/v1/jobs/${job.id}/result`))).body }
  }
  return { paths, store, project, fake, route, handler, scriptFile, start, run }
}
function noOverlap(script, log) {
  const occupied = [...script.lines.map((l) => [l.t0, l.t1]), ...log.narration.map((n) => [n.t, n.t + n.duration])].sort((a, b) => a[0] - b[0])
  for (let i = 1; i < occupied.length; i++) assert.ok(occupied[i][0] >= occupied[i - 1][1], JSON.stringify(occupied))
  assert.ok(occupied.every(([a, b]) => a >= 0 && b <= fixture.transcript.durationSec))
}

test('내장 해설 작업: 실제 길이·audio·2초 응답·재실행·재시작 보존·목소리 미리 듣기', async (t) => {
  const s = await setup(t, [{ t: 0, text: '어떤 일이 생길까요?', voice: 'Yuna' }])
  const before = await listVoices(s.paths.dataDirectory, 'darwin')
  assert.equal(before.length, 3); assert.ok(before.every((v) => v.previewPath.endsWith('.wav') && !v.previewAvailable))
  const { result, job } = await s.run()
  assert.deepEqual(result.warnings, [])
  const n = result.overseasScript.narration[0]
  assert.equal(n.voice, 'Yuna'); assert.equal(await waveDuration(n.audio), 2)
  assert.equal(result.artifacts.filter((a) => a.kind === 'audio').length, 1)
  const log = JSON.parse(await readFile(result.artifacts[1].path))
  assert.equal(log.narration[0].duration, 2); assert.equal(log.aiAttempts, 0); noOverlap(result.overseasScript, log)
  assert.deepEqual(JSON.parse(await readFile(s.scriptFile)), result.overseasScript)
  assert.deepEqual((await Store.load(s.paths)).getJob(job.id).overseasScript, result.overseasScript)
  const voices = await listVoices(s.paths.dataDirectory, 'darwin')
  assert.equal(voices[0].previewAvailable, true); assert.equal(await waveDuration(voices[0].previewPath), 2)
  const old = await readFile(n.audio), again = await s.run()
  assert.notEqual(again.result.overseasScript.narration[0].audio, n.audio)
  assert.deepEqual(await readFile(n.audio), old)
  await assert.rejects(access(s.fake.builtinCalls[0].target)) // ASCII scratch was removed.
})

test('알리바바 두 목소리: 요청·키 분리·틀린 WAV 길이 무시·48kHz 실측', async (t) => {
  const calls = []
  const download = wav(2.5, 24000); download.writeUInt32LE(480, 40)
  const s = await setup(t, [
    { t: 0, text: '여성 해설', voice: 'longanlingxin' }, { t: 10, text: '남성 해설', voice: 'longanlufeng' },
  ], { dependencies: { provider: () => 'alibaba', getKey: async () => 'secret-token', fetch: async (url, init) => {
    calls.push({ url: String(url), init })
    if (init.method === 'POST') return Response.json({ output: { audio: { url: 'https://sample.oss-ap-southeast-1.aliyuncs.com/voice.wav' } } })
    return new Response(download)
  } } })
  const { result } = await s.run()
  assert.deepEqual(result.warnings, []); assert.equal(s.fake.builtinCalls.length, 0)
  assert.deepEqual(result.overseasScript.narration.map((n) => n.voice), ['longanlingxin', 'longanlufeng'])
  for (const call of calls.filter((c) => c.init.method === 'POST')) {
    const body = JSON.parse(call.init.body)
    assert.equal(body.model, 'qwen-audio-3.0-tts-plus'); assert.deepEqual(body.input.language_hints, ['ko'])
    assert.equal(call.init.headers.Authorization, 'Bearer secret-token'); assert.equal(call.init.redirect, 'error')
  }
  assert.ok(calls.filter((c) => !c.init.method).every((c) => !c.init.headers))
  assert.ok(s.fake.ffmpegCalls.every(({ args }) => args.includes('-ignore_length')))
  for (const n of result.overseasScript.narration) assert.equal(await waveDuration(n.audio), 2.5)
  assert.doesNotMatch(JSON.stringify(result), /secret-token|oss-ap/)
  const log = JSON.parse(await readFile(result.artifacts[1].path)); noOverlap(result.overseasScript, log)
})

for (const mode of ['missing-key', 'network', 'bad-download', 'invalid-wave']) test(`알리바바 ${mode}: 내장 대체와 경고, 키·원격 오류 비노출`, async (t) => {
  const s = await setup(t, [{ t: 0, text: '해설', voice: 'longanlufeng' }], { dependencies: {
    provider: () => 'alibaba', getKey: async () => mode === 'missing-key' ? undefined : 'secret-token', fetch: async (url, init) => {
      if (mode === 'network') throw Error('secret-token private-provider-message')
      if (!init.method) return new Response('not a wav')
      return Response.json({ output: { audio: { url: mode === 'bad-download' ? 'https://localhost/private' : 'https://sample.aliyuncs.com/voice.wav' } } })
    },
  } })
  const { result } = await s.run()
  assert.equal(result.overseasScript.narration[0].voice, 'Yuna')
  assert.equal(s.fake.builtinCalls.length, 1); assert.match(result.warnings[0], /내장 음성/)
  assert.doesNotMatch(JSON.stringify(result), /secret-token|private-provider-message/)
})

test('AI 없음: 가장 가까운 ±3초 무음으로 이동·불가능하면 제외·해설끼리 겹침도 0', async (t) => {
  const s = await setup(t, [
    { t: 7, text: '첫 해설', voice: 'Yuna' }, { t: 8, text: '겹친 해설', voice: 'Yuna' }, { t: 19, text: '긴 해설', voice: 'Yuna' },
  ], { duration: (text) => text === '긴 해설' ? 8 : 2 })
  const { result } = await s.run()
  assert.deepEqual(result.overseasScript.narration.map((n) => n.t), [7, 10])
  assert.ok(result.warnings.some((w) => w.startsWith('narration_moved:') && w.includes('겹친 해설')))
  assert.ok(result.warnings.some((w) => w.startsWith('narration_dropped:') && w.includes('긴 해설')))
  const log = JSON.parse(await readFile(result.artifacts[1].path)); noOverlap(result.overseasScript, log)
  assert.equal(nearestNarrationTime(8, 2, [{ start: 0, end: 9 }, { start: 10, end: 20 }]), 7)
  assert.equal(nearestNarrationTime(8, 2, [{ start: 11, end: 13 }]), 11)
  assert.equal(nearestNarrationTime(8, 2, [{ start: 11.01, end: 14 }]), undefined)
  assert.deepEqual(narrationGaps([{ start: 0, end: 20 }], fixture.script.lines, 20), [{ start: 0, end: 9 }, { start: 10, end: 20 }])
})

for (const mode of ['shorten', 'move', 'invalid', 'failure', 'unavailable']) test(`AI 겹침 조정 ${mode}: 한 번 요청하고 실제 재생 길이로 최종 검사`, async (t) => {
  let calls = 0
  const provider = { id: 'anthropic-api', detect: async () => ({ available: mode !== 'unavailable' }), complete: async (request) => {
    calls++; const input = JSON.parse(request.user)
    assert.deepEqual(input.conflicts, [0]); assert.equal(input.narration[0].duration, 2)
    if (mode === 'failure') throw Error('private-error')
    return { text: JSON.stringify(mode === 'invalid' ? { changes: [{ index: 999, t: 99, text: 'bad' }] } : { changes: [{ index: 0, t: mode === 'move' ? 10 : 8, text: mode === 'shorten' ? '짧게' : '긴 해설 문장' }] }) }
  } }
  const s = await setup(t, [{ t: 8, text: '긴 해설 문장', voice: 'Yuna' }], {
    duration: (text) => text === '짧게' ? 1 : 2,
    config: { priority: [provider.id], providers: [provider], model: () => 'fixture' },
  })
  const { result } = await s.run(), n = result.overseasScript.narration[0]
  assert.equal(calls, mode === 'unavailable' ? 0 : 1)
  assert.equal(n.t, mode === 'shorten' ? 8 : mode === 'move' ? 10 : 7)
  assert.equal(await waveDuration(n.audio), mode === 'shorten' ? 1 : 2)
  assert.equal(s.fake.builtinCalls.length, mode === 'shorten' ? 2 : 1)
  const log = JSON.parse(await readFile(result.artifacts[1].path)); noOverlap(result.overseasScript, log)
  assert.doesNotMatch(JSON.stringify(result), /private-error/)
})

test('권리·대본·입력 잠금은 생성 전에 검사, 빈 해설도 정상 완료', async (t) => {
  const s = await setup(t, [])
  await assert.rejects(s.route(request('POST', `/v1/projects/${s.project.id}/narrate`, { extra: true })), /입력/)
  await writeJson(rightsFile(s.paths, s.project.id), { allowed: false })
  await assert.rejects(s.start(), (e) => e.code === 'rights_required')
  await writeJson(rightsFile(s.paths, s.project.id), own)
  await rm(s.scriptFile)
  await assert.rejects(s.start(), /대본/)
  await writeFile(s.scriptFile, JSON.stringify({ ...fixture.script, narration: [] }))
  const { result } = await s.run()
  assert.deepEqual(result.overseasScript.narration, []); assert.deepEqual(result.warnings, [])
  assert.equal(s.fake.builtinCalls.length, 0)
})

test('생성 취소·권리 변경은 최신 대본을 덮어쓰지 않음', async (t) => {
  for (const mode of ['cancel', 'rights']) {
    let entered, release
    const ready = new Promise((r) => { entered = r }), hold = new Promise((r) => { release = r })
    const s = await setup(t, [{ t: 0, text: '해설', voice: 'Yuna' }], { dependencies: { builtin: async (_text, _voice, target, context) => {
      entered(); await hold; context.signal.throwIfAborted(); await writeFile(target, wav(2))
    } } })
    const before = await readFile(s.scriptFile)
    const response = await s.start(); await ready
    if (mode === 'cancel') await s.route(request('POST', `/v1/jobs/${response.body.jobId}/cancel`, {}))
    else await writeJson(rightsFile(s.paths, s.project.id), { allowed: false })
    release()
    const job = await finish(s.store, response.body.jobId)
    assert.equal(job.status, mode === 'cancel' ? 'cancelled' : 'failed')
    if (mode === 'rights') assert.equal(job.error.code, 'rights_required')
    assert.deepEqual(await readFile(s.scriptFile), before)
  }
})

test('음성 공급자 기본값·변경·재시작, 알리바바 키는 기존 암호화 저장소만 사용', async (t) => {
  const paths = enginePaths(await temp(t))
  const credentials = composeCredentials(paths.composeCredentials, {
    usable: () => true, encrypt: (s) => Buffer.from(s.split('').reverse().join('')), decrypt: (b) => b.toString().split('').reverse().join(''),
  })
  const settings = await createDesktopSettings(paths, '/tmp/results', credentials, false)
  assert.equal(settings.current.voiceProvider, 'builtin')
  await settings.route(request('PUT', '/v1/settings', { voiceProvider: 'alibaba' }))
  await settings.route(request('PUT', '/v1/keys/alibaba-tts', { key: 'alibaba-private-token' }))
  assert.equal(await credentials.get('alibaba-tts'), 'alibaba-private-token')
  assert.doesNotMatch(await readFile(paths.composeCredentials.file, 'utf8'), /alibaba-private-token/)
  assert.doesNotMatch(JSON.stringify((await settings.route(request('GET', '/v1/settings'))).body), /private-token/)
  assert.equal((await createDesktopSettings(paths, '/tmp/results', credentials, false)).current.voiceProvider, 'alibaba')
  await assert.rejects(settings.route(request('PUT', '/v1/settings', { voiceProvider: 'unknown' })))
  await settings.route(request('PUT', '/v1/keys/alibaba-tts', { key: null }))
  assert.equal(await credentials.get('alibaba-tts'), undefined)
})

test('깨진 WAV·HTTPS 아닌 다운로드는 사용하지 않음', async (t) => {
  const file = join(await temp(t), 'bad.wav')
  await writeFile(file, wav(1).subarray(0, 50)); await assert.rejects(waveDuration(file))
  for (const url of ['http://sample.aliyuncs.com/a', 'https://localhost/a', 'https://sample.aliyuncs.com.evil.test/a', 'https://u:p@sample.aliyuncs.com/a']) {
    let calls = 0
    await assert.rejects(alibabaVoice('설명', 'longanlingxin', file, ctx(), {
      getKey: async () => 'secret', fetch: async () => { calls++; return Response.json({ output: { audio: { url } } }) },
    }))
    assert.equal(calls, 1)
  }
})

test('실제 내장 한국어 음성 → 48kHz WAV 실측 (명시 실행)', async (t) => {
  if (!process.env.SHORTCUT_REAL_BUILTIN_VOICE || !['darwin', 'win32'].includes(process.platform)) return t.skip('SHORTCUT_REAL_BUILTIN_VOICE=1과 LGPL FFmpeg를 지정하면 내장 음성을 시험합니다.')
  const native = nativePaths(await temp(t), undefined, { ...process.env, SHORTCUT_FFMPEG: process.env.SHORTCUT_FFMPEG ?? join(__dirname, `../../../native/${process.platform}-${process.arch}/${process.platform === 'win32' ? 'ffmpeg.exe' : 'ffmpeg'}`) })
  if (!await isReadableFile(native.executable('ffmpeg'))) return t.skip('LGPL FFmpeg 실행 파일 필요')
  const output = join(await temp(t), '실제 음성.wav')
  const result = await voiceGenerator(createNativeTools(native))('안녕하세요. 쇼트컷 해설 음성입니다.', 'Yuna', 'builtin', output, { ...ctx(), signal: AbortSignal.timeout(60000) })
  assert.ok(result.duration > .5 && result.duration < 20)
  assert.equal(await waveDuration(output), result.duration)
})

test('GET /v1/voices는 공급자 호출 없이 내장·알리바바 목록과 경로를 반환', async (t) => {
  t.mock.method(globalThis, 'fetch', () => assert.fail('unexpected external network'))
  const { workflowRoute } = require('../src/main/engine/workflow.ts')
  const paths = enginePaths(await temp(t)), store = await Store.load(paths)
  const queue = new JobQueue(store, { handlers: [] }); t.after(() => queue.stop())
  const route = createRouter(store, queue, 'test', async () => ({}), workflowRoute(paths, (id) => store.getProject(id)))
  const before = performance.now(), result = await route(request('GET', '/v1/voices'))
  assert.equal(result.status, 200); assert.ok(performance.now() - before < 2000)
  assert.deepEqual(result.body.map((v) => v.id), [process.platform === 'win32' ? 'Heami' : 'Yuna', 'longanlingxin', 'longanlufeng'])
  assert.ok(result.body.every((v) => v.previewPath.endsWith('.wav') && !v.previewAvailable))
})
