const { test } = require('node:test')
const assert = require('node:assert/strict')
const { mkdtemp, mkdir, readFile, writeFile, rm } = require('node:fs/promises')
const { join } = require('node:path')
const { tmpdir } = require('node:os')
const { checkScript, scriptByRules, scriptTable, checkSource } = require('../src/main/engine/overseas/script.ts')
const { generateOverseasScript, overseasScriptHandler } = require('../src/main/engine/overseas/script-job.ts')
const { collectWhisperLanguage, transcribeAudio, chunkAudio } = require('../src/main/engine/analysis/transcribe.ts')
const { writePcm } = require('../src/main/engine/analysis/wav.ts')
const { analyzeHandler } = require('../src/main/engine/analysis/analyze.ts')
const { enginePaths } = require('../src/main/engine/paths.ts')
const { Store } = require('../src/main/engine/store.ts')
const { JobQueue } = require('../src/main/engine/queue.ts')
const { createRouter } = require('../src/main/engine/router.ts')
const { writeJson } = require('../src/main/engine/files.ts')
const { rightsFile } = require('../src/main/engine/overseas/rights.ts')
const fixtures = ['english-dialogue', 'english-sparse', 'japanese-reaction'].map((name) => [name, require(`./fixtures/overseas/${name}.json`)])
const context = () => ({ signal: AbortSignal.timeout(5000), trackChild: () => () => {} })
function recorded(responses) {
  const requests = []
  const provider = { id: 'anthropic-api', detect: async () => ({ available: true }), complete: async (request) => {
    requests.push(request)
    const response = responses[Math.min(requests.length - 1, responses.length - 1)]
    if (response instanceof Error) throw response
    return { text: typeof response === 'string' ? response : JSON.stringify(response), usage: { input: 7, output: 5 } }
  } }
  return { requests, config: { providers: [provider], priority: [provider.id], model: () => 'fixture' } }
}
async function temp(t) { const dir = await mkdtemp(join(tmpdir(), 'overseas-')); t.after(() => rm(dir, { recursive: true, force: true })); return dir }
async function finish(store, id) {
  for (let i = 0; i < 500; i++) { const job = store.getJob(id); if (!['working', 'input_required'].includes(job.status)) return job; await new Promise((r) => setTimeout(r, 5)) }
  throw Error('timeout')
}
const allowed = { allowed: true, rights: { license: 'own', note: '직접 촬영', url: '', author: '나', title: '원본', checkedAt: '2026-12-18T00:00:00Z', method: 'user' } }

for (const [name, fixture] of fixtures) test(`고정 원본 ${name}: 원문·원본 시각·한국어 대본표와 꾸밈 추천, 네트워크 없음`, async (t) => {
  t.mock.method(globalThis, 'fetch', () => assert.fail('unexpected network'))
  const { transcript, silences, script } = fixture
  const { config, requests } = recorded([script])
  const result = await generateOverseasScript(transcript, silences, {}, config, context())
  assert.deepEqual(result.script, script)
  assert.equal(result.log.attempts, 1); assert.equal(result.log.fallback, false)
  assert.deepEqual(result.warnings, [])
  const prompt = JSON.parse(requests[0].user)
  assert.deepEqual(prompt.silences, silences)
  assert.deepEqual(prompt.lines, scriptTable(transcript))
  assert.deepEqual(prompt.words.map((s) => s.words), transcript.segments.map((s) => s.words))
  const fallback = await generateOverseasScript(transcript, silences, {}, undefined, context())
  assert.equal(fallback.script.template, name === 'english-sparse' ? 'haeseol' : 'daesa')
  assert.ok(fallback.script.lines.every((l) => l.ko === '' && l.who === '화자1'))
  assert.deepEqual(fallback.script.titleBand, []); assert.deepEqual(fallback.script.narration, [])
  assert.deepEqual(fallback.warnings, ['translation_missing'])
})

test('규칙 추천은 15% 미만만 해설, 선택 꾸밈도 실패하면 규칙으로 대체', async () => {
  const { transcript, silences } = structuredClone(fixtures[0][1])
  transcript.durationSec = 4 / .15
  assert.equal(scriptByRules(transcript).template, 'daesa')
  transcript.durationSec += .01
  assert.equal(scriptByRules(transcript).template, 'haeseol')
  const { script, warnings } = await generateOverseasScript(transcript, silences, { template: 'banung', provider: 'rules' }, recorded([{}]).config, context())
  assert.equal(script.template, 'haeseol'); assert.deepEqual(warnings, ['translation_missing'])
})

test('잘못된 JSON·자료 형식·번역·시각·해설은 한 번 되묻고, 재실패는 미번역 성공', async () => {
  const { transcript, silences, script } = fixtures[0][1]
  for (const responses of [[{}, script], ['{bad', script], [new Error('private-key'), script], [{}, {}], [new Error('private-key'), new Error('private-key')]]) {
    const { config, requests } = recorded(responses)
    const result = await generateOverseasScript(transcript, silences, {}, config, context())
    assert.equal(result.log.attempts, 2)
    assert.equal(result.log.fallback, responses[1] !== script)
    assert.ok(JSON.parse(requests[1].user).errors.length)
    assert.doesNotMatch(JSON.stringify({ requests, result }), /private-key/)
  }
  const unavailable = recorded([script]); unavailable.config.providers[0].detect = async () => ({ available: false })
  const result = await generateOverseasScript(transcript, silences, {}, unavailable.config, context())
  assert.equal(result.log.attempts, 0); assert.equal(result.log.provider, 'rules')
  assert.deepEqual(unavailable.requests, [])
})

test('검사기는 원문 변경·단어 밖 시각·중복 줄·긴 자막·무음 밖 해설·꾸밈 변경을 거부', () => {
  const { transcript, silences, script } = fixtures[0][1]
  const mutations = [
    (s) => { s.extra = 'unexpected' }, (s) => { delete s.lines[0].who },
    (s) => { s.lines[0].id = 'l2' }, (s) => { s.lines[0].t0 = 1.12 },
    (s) => { s.lines[0].t0 = 1.001 }, (s) => { s.lines[0].t1 = 1 },
    (s) => { s.lines[0].t1 = 13 }, (s) => { s.lines[1].t0 = 2 },
    (s) => { s.lines[0].original = 'invented speech' }, (s) => { s.lines[0].lang = 'ja' },
    (s) => { s.lines[0].ko = '' }, (s) => { s.lines[0].ko = 'English only' },
    (s) => { s.lines[0].ko = '가'.repeat(13) }, (s) => { s.lines[0].ko = '가\n나' },
    (s) => { s.lines[0].ko = '가/' }, (s) => { s.lines[0].who = '' },
    (s) => { s.lines = [] }, (s) => { s.titleBand = ['제목'] },
    (s) => { delete s.lines[0].emphasis }, (s) => { s.lines[0].emphasis.d = 99 },
    (s) => { s.narration = [{ t: 1, text: '설명', voice: 'Yuna' }] },
    (s) => { s.narration = [{ t: 0, text: '설명', voice: 'Yuna', audio: '/untrusted.wav' }] },
    (s) => { s.template = 'haeseol' },
  ]
  for (const mutate of mutations) { const bad = structuredClone(script); mutate(bad); assert.throws(() => checkScript(bad, transcript, silences, { template: 'daesa' }), undefined, mutate.toString()) }
  const split = structuredClone(script)
  const first = split.lines.shift()
  split.lines.unshift({ ...first, t1: 2, original: 'Is this', ko: '이거' }, { ...first, t0: 2, original: 'for me?', ko: '나 주는 거야?' })
  split.lines.forEach((line, i) => { line.id = `l${i + 1}` })
  assert.doesNotThrow(() => checkScript(split, transcript, silences))
  const merged = structuredClone(script)
  merged.lines = [{ ...merged.lines[0], t1: 8, original: 'Is this for me? Yes, surprise!', ko: '나한테?/응, 선물!' }]
  merged.template = 'haeseol_daesa'
  assert.doesNotThrow(() => checkScript(merged, transcript, silences))
})

test('취소는 미번역 성공으로 바꾸지 않고, 잘못된 선행 자료는 AI 호출 전에 거부', async () => {
  const { transcript, silences, script } = fixtures[0][1]
  const controller = new AbortController(), { config } = recorded([script])
  config.providers[0].complete = async () => { controller.abort(Error('cancelled')); throw Error('private') }
  await assert.rejects(generateOverseasScript(transcript, silences, {}, config, { ...context(), signal: controller.signal }), /cancelled/)
  for (const invalid of [undefined, { ...transcript, durationSec: 0 }, { ...transcript, segments: [{ ...transcript.segments[0], words: [] }] }]) {
    assert.throws(() => checkSource(invalid, silences))
  }
  assert.throws(() => checkSource(transcript, [{ start: 2, end: 1 }]))
})

test('작업 API: 권리 잠금·2초 응답·고정 3개 결과·경고·파일·재시작 보존', async (t) => {
  t.mock.method(globalThis, 'fetch', () => assert.fail('unexpected network'))
  const paths = enginePaths(await temp(t)), store = await Store.load(paths)
  const { config, requests } = recorded(fixtures.map(([, f]) => f.script))
  const queue = new JobQueue(store, { handlers: [overseasScriptHandler(paths, config), analyzeHandler(store, {}, () => '')] }); t.after(() => queue.stop())
  const route = createRouter(store, queue, 'test', async () => ({}))
  for (const [name, f] of fixtures) {
    const project = await store.createProject({ kind: 'reel', flow: 'overseas' })
    const start = (body = {}) => route({ method: 'POST', url: new URL(`http://local/v1/projects/${project.id}/overseas-script`), body })
    for (const type of ['analyze', 'overseas-script']) await assert.rejects(queue.start({ projectId: project.id, type, input: {} }), (e) => e.code === 'rights_required')
    await writeJson(rightsFile(paths, project.id), { allowed: false })
    await assert.rejects(start(), (e) => e.code === 'rights_required')
    await writeJson(rightsFile(paths, project.id), allowed)
    await assert.rejects(start(), /받아쓰기/)
    await mkdir(paths.project(project.id).analysis)
    await writeJson(paths.analysisFile(project.id, 'transcript.source.json'), f.transcript)
    await writeJson(paths.project(project.id).analysisInfo, { schemaVersion: 1, steps: {}, silences: f.silences })
    await assert.rejects(start({ unknown: true }), (e) => e.code === 'invalid_input')
    const before = performance.now(), response = await start()
    assert.equal(response.status, 202); assert.ok(performance.now() - before < 2000)
    const job = await finish(store, response.body.jobId)
    assert.equal(job.status, 'completed', JSON.stringify(job.error))
    const result = await route({ method: 'GET', url: new URL(`http://local/v1/jobs/${job.id}/result`) })
    assert.deepEqual(result.body.overseasScript, f.script, name)
    assert.deepEqual(result.body.warnings, [])
    assert.deepEqual(JSON.parse(await readFile(result.body.artifacts[0].path)), f.script)
    const immutable = result.body.artifacts[0].path
    const fallback = await finish(store, (await start({ provider: 'rules' })).body.jobId)
    assert.equal(fallback.status, 'completed')
    const fallbackResult = await route({ method: 'GET', url: new URL(`http://local/v1/jobs/${fallback.id}/result`) })
    assert.deepEqual(fallbackResult.body.warnings, ['translation_missing'])
    assert.ok(fallbackResult.body.overseasScript.lines.every((l) => l.ko === ''))
    assert.deepEqual((await Store.load(paths)).getJob(fallback.id).overseasScript, fallbackResult.body.overseasScript)
    assert.deepEqual(JSON.parse(await readFile(join(paths.project(project.id).directory, 'overseas-script.json'))), fallbackResult.body.overseasScript)
    assert.deepEqual(JSON.parse(await readFile(immutable)), f.script)
  }
  assert.equal(requests.length, 3)
})

test('생성 도중 권리를 다시 확인 중이면 저장 잠금, 대기하던 대본도 실행 잠금', async (t) => {
  const paths = enginePaths(await temp(t)), store = await Store.load(paths)
  const project = await store.createProject({ kind: 'reel', flow: 'overseas' }), f = fixtures[0][1]
  await writeJson(rightsFile(paths, project.id), allowed)
  await mkdir(paths.project(project.id).analysis)
  await writeJson(paths.analysisFile(project.id, 'transcript.source.json'), f.transcript)
  await writeJson(paths.analysisFile(project.id, 'silences.json'), f.silences)
  let enter, release
  const entered = new Promise((resolve) => { enter = resolve }), hold = new Promise((resolve) => { release = resolve })
  const { config, requests } = recorded([f.script])
  config.providers[0].complete = async () => { requests.push('called'); enter(); await hold; return { text: JSON.stringify(f.script) } }
  const queue = new JobQueue(store, { handlers: [overseasScriptHandler(paths, config)] }); t.after(() => queue.stop())
  const job = await queue.start({ projectId: project.id, type: 'overseas-script', input: {} })
  await entered
  const queued = await queue.start({ projectId: project.id, type: 'overseas-script', input: {} })
  await writeJson(rightsFile(paths, project.id), { allowed: false, pendingJobId: 'pending' })
  release()
  for (const id of [job.id, queued.id]) {
    const result = await finish(store, id)
    assert.equal(result.status, 'failed'); assert.equal(result.error.code, 'rights_required')
  }
  assert.equal(requests.length, 1)
  await assert.rejects(readFile(join(paths.project(project.id).directory, 'overseas-script.json')), { code: 'ENOENT' })
})

test('해외 자동 감지는 일본어를 보존하고 한·영 전용 판별은 기존대로 유지', () => {
  const lines = ['auto-detected language: ja (p = 0.8)', 'shortcut_languages: ko=0.14 en=0.03']
  const source = [], legacy = []
  for (const line of lines) { collectWhisperLanguage(line, source, true); collectWhisperLanguage(line, legacy) }
  assert.deepEqual(source, ['ja']); assert.deepEqual(legacy, ['ko'])
  assert.equal(chunkAudio(45 * 16000, [], 20 * 16000).length, 3)
})

test('whisper.cpp 모의 실행: 일본어 원어 감지·ja 해독·ASCII 경로·한국어 흐름 격리', async (t) => {
  const dir = await temp(t), paths = enginePaths(dir), audio = join(dir, 'audio.wav'), model = join(dir, 'model.bin')
  const samples = Buffer.alloc(4 * 16000 * 2)
  for (let i = .5 * 16000; i < 1.5 * 16000; i++) samples.writeInt16LE(i % 2 ? 8000 : -8000, i * 2)
  await writePcm(audio, samples); await writeFile(model, 'stub')
  const calls = []
  const tools = { whisper: async (args, ctx) => {
    calls.push(args)
    assert.match(ctx.cwd, /^[\x20-\x7e]+$/)
    if (args.includes('-dl')) {
      ctx.onStderrLine('auto-detected language: ja (p = 0.8)')
      ctx.onStderrLine('shortcut_languages: ko=0.14 en=0.03')
    } else {
      assert.equal(args[args.indexOf('-l') + 1], 'ja')
      const target = args[args.indexOf('-of') + 1]
      await writeFile(join(ctx.cwd, target + '.json'), JSON.stringify({ transcription: [{ text: 'ありがとう。', offsets: { from: 500, to: 1500 }, tokens: [{ text: 'ありがとう。', p: .95 }] }] }))
    }
  } }
  const ctx = { ...context(), job: { projectId: 'p', id: 'j' }, jobDir: paths.job('p', 'j').directory, log: { info() {}, error() {} } }
  await mkdir(ctx.jobDir, { recursive: true })
  const result = await transcribeAudio(tools, paths, ctx, audio, [], 'medium', model, join(dir, 'transcript.json'), () => {}, true)
  assert.equal(result.language, 'ja'); assert.equal(result.segments[0].language, 'ja')
  assert.equal(result.segments[0].text, 'ありがとう。'); assert.equal(calls.length, 2)
  assert.ok(calls.every((args) => !args.includes('-tr')))
})

test('해외 analyze 작업은 원어 감지와 무음표를 저장하고 대본 작업으로 연결', async (t) => {
  const dir = await temp(t), paths = enginePaths(dir), store = await Store.load(paths)
  const source = join(dir, 'source.wav'), model = join(dir, 'model.bin')
  const samples = Buffer.alloc(4 * 16000 * 2)
  for (let i = .5 * 16000; i < 1.5 * 16000; i++) samples.writeInt16LE(i % 2 ? 8000 : -8000, i * 2)
  await writePcm(source, samples); await writeFile(model, 'stub')
  const project = await store.createProject({ kind: 'reel', flow: 'overseas', sourcePath: source })
  await writeJson(rightsFile(paths, project.id), allowed)
  let language
  const tools = {
    ffprobe: async (args) => ({ stdout: args.includes('stream=codec_type,codec_name') ? '{"streams":[]}' : args.includes('a:0') ? '0' : JSON.stringify({ streams: [{ width: 1080, height: 1920, avg_frame_rate: '30/1', r_frame_rate: '30/1' }], format: { duration: '4' } }) }),
    ffmpeg: async (args, ctx) => {
      if (args.includes('-af')) {
        ctx.onStderrLine('silence_start: 0'); ctx.onStderrLine('silence_end: 0.5')
      } else await writeFile(args.at(-1), await readFile(source))
      return { stdout: '' }
    },
    whisper: async (args, ctx) => {
      if (args.includes('-dl')) {
        ctx.onStderrLine('auto-detected language: ja (p = 0.8)')
        ctx.onStderrLine('shortcut_languages: ko=0.14 en=0.03')
      } else {
        language = args[args.indexOf('-l') + 1]
        await writeFile(join(ctx.cwd, args[args.indexOf('-of') + 1] + '.json'), JSON.stringify({ transcription: [{ text: 'ありがとう。', offsets: { from: 500, to: 1500 }, tokens: [{ text: 'ありがとう。', p: .95 }] }] }))
      }
    },
  }
  const queue = new JobQueue(store, { handlers: [analyzeHandler(store, tools, () => model), overseasScriptHandler(paths)] }); t.after(() => queue.stop())
  const analysis = await finish(store, (await queue.start({ projectId: project.id, type: 'analyze', input: { steps: ['audio', 'silences', 'transcribe'] } })).id)
  assert.equal(analysis.status, 'completed', JSON.stringify(analysis.error)); assert.equal(language, 'ja')
  assert.deepEqual(JSON.parse(await readFile(paths.project(project.id).analysisInfo.file)).silences, [{ start: 0, end: .5 }])
  const script = await finish(store, (await queue.start({ projectId: project.id, type: 'overseas-script', input: {} })).id)
  assert.equal(script.status, 'completed', JSON.stringify(script.error))
  assert.equal(script.overseasScript.lines[0].original, 'ありがとう。')
  assert.equal(script.overseasScript.lines[0].lang, 'ja')
  assert.deepEqual(script.warnings, ['translation_missing'])
})
