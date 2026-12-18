const { test } = require('node:test')
const assert = require('node:assert/strict')
const { mkdtemp, writeFile, readFile, rm } = require('node:fs/promises')
const { join } = require('node:path')
const { tmpdir } = require('node:os')
const catalog = require('../../../packages/scenes/dist/catalog.json')
const { whatifByRules, validateWhatif, expandWhatif } = require('../src/main/engine/compose/whatif.ts')
const { editWhatifBeat, whatifCaptions, whatifVisualChecks } = require('../src/shared/whatif-delivery.ts')
const { requestWhatifStory, saveWhatifEdits } = require('../src/renderer/whatif-workflow.ts')
const { workflowApi } = require('../src/renderer/workflow.ts')
const { whatifSoundId, collectSoundCues, buildEffectBus } = require('../src/main/engine/render/sound-effects.ts')
const { finishWhatifAudio, whatifSilenceFilter, loudnessReport } = require('../src/main/engine/render/whatif-audio.ts')
const { generateWhatifCaptions } = require('../src/main/engine/compose/whatif-captions.ts')
const { ko } = require('../src/renderer/strings.ko.ts')
const input = { question: '만약 광화문광장에 나만 남았다면?', firstSet: 'three.gwanghwamun', seconds: 60, counter: 'survivors', provider: 'rules' }
const story = () => whatifByRules(input)
const context = () => ({ signal: AbortSignal.timeout(5000), trackChild: () => () => {} })

function fake(failure) {
  const calls = []
  const api = workflowApi({ api: { async request(method, path, body) {
    calls.push({ method, path, body })
    if (path.endsWith('/whatif-story')) return { status: 202, body: { jobId: 'story' } }
    if (path === '/v1/jobs/story') return { status: 200, body: failure
      ? { id: 'story', status: 'failed', error: { code: failure } } : { id: 'story', status: 'completed', planId: 'generated' } }
    if (path.endsWith('/whatif-validate')) {
      try { return { status: 200, body: { plan: expandWhatif(validateWhatif(body.story, catalog, body.seconds), body.seconds) } } }
      catch (error) { return { status: 400, body: { error: { code: 'invalid_input', message: error.message } } } }
    }
    if (path.endsWith('/plans/latest')) return { status: 200, body: { id: 'generated', plan: expandWhatif(story(), 60) } }
    if (path.endsWith('/plans')) return { status: 201, body: { id: 'edited' } }
    return { status: 404, body: { error: { code: 'not_found' } } }
  } } })
  return { api, calls }
}

test('주제 → 이야기 확인 → 수정본 저장은 기존 작업 기다리기와 계획 저장을 쓴다', async () => {
  const { api, calls } = fake()
  const displayed = [], persisted = []
  const result = await requestWhatifStory(api, 'project', input, (job) => displayed.push(job.id), async (id) => persisted.push(id))
  assert.deepEqual(persisted, ['story'])
  assert.deepEqual(displayed, ['story', 'story'])
  assert.equal(calls[0].path, '/v1/projects/project/whatif-story')
  assert.deepEqual(calls[0].body, input)
  const edited = editWhatifBeat(result.plan.whatif, 1, { caption: '창밖을 다시 바라봅니다.' })
  const saved = await saveWhatifEdits(api, 'project', edited, 60)
  assert.equal(saved.planId, 'edited')
  assert.equal(saved.plan.whatif.beats[1].caption, '창밖을 다시 바라봅니다.')
  assert.equal(saved.plan.source.kind, 'whatif')
  assert.deepEqual(saved.plan.output, { width: 1080, height: 1920, fps: 30 })
  assert.equal(saved.plan.sfx, true)
  const before = calls.length
  await assert.rejects(saveWhatifEdits(api, 'project', { ...edited, counter: { ...edited.counter, source: '', label: '남은 사람' } }, 60))
  assert.equal(calls.length, before + 1, '엔진 검증에서 잘못된 편집을 거부하고 저장하지 않음')
  assert.ok(calls.at(-1).path.endsWith('/whatif-validate'))
  assert.ok(calls[4].path.endsWith('/whatif-validate'))
})

test('마지막 문장·반전 자막·첫 제목을 고치면 서로 맞물린 칸도 함께 바뀐다', () => {
  let edited = editWhatifBeat(story(), 0, { centerTitle: '만약 청계천에 나만 남았다면?' })
  assert.equal(edited.question, edited.beats[0].centerTitle)
  const i = edited.beats.findIndex(({ t }) => t === edited.reversal.at)
  edited = editWhatifBeat(edited, i, { caption: '그때, 하늘에 글자가 뜹니다.' })
  assert.equal(edited.reversal.text, edited.beats[i].caption)
  edited = editWhatifBeat(edited, edited.beats.length - 1, { caption: '돌아갈까요, 남아 있을까요?' })
  assert.equal(edited.ending, edited.beats.at(-1).caption)
  assert.doesNotThrow(() => validateWhatif(edited, catalog, 60))
  const badTime = editWhatifBeat(edited, 1, { t: 1 })
  assert.throws(() => validateWhatif(badTime, catalog, 60), /2~3초/u)
})

test('모든 장소에 바탕 소리를 깔고 소리 이름을 키트 파일로 바꾸며 반전에만 기본 쿵을 넣는다', () => {
  for (const scene of catalog.scenes.filter(({ kind, id }) => kind === 'three' && id !== 'three.alien-seoul')) {
    const plan = expandWhatif(whatifByRules({ ...input, firstSet: scene.id }), 60)
    plan.whatif.beats[1].sfx = 'train_brake.mp3'
    const cues = collectSoundCues(plan, catalog, 60)
    assert.equal(cues.filter(({ loopSamples }) => loopSamples > 0).reduce((sum, cue) => sum + cue.duration, 0), 60)
    assert.ok(cues.some(({ sound, time }) => sound === 'whatif-train-brake' && time === 2.5))
    assert.ok(cues.some(({ sound, time }) => sound === 'whatif-boom' && time === plan.whatif.reversal.at))
    assert.equal(cues.length, plan.items.length + 2)
    const bus = buildEffectBus(cues, 2, 60, true)
    assert.match(bus.filters.join(';'), /aloop=loop=-1:size=\d+,atrim=duration=/u)
    assert.match(bus.filters.join(';'), /apad=whole_dur=60,alimiter=.*atrim=duration=60/u)
  }
  assert.equal(whatifSoundId('city_wind.mp3'), 'whatif-city-wind')
  assert.equal(whatifSoundId('../../secret'), undefined)
})

test('소리 전체에 반전 전 2초 무음을 적용하고 두 번 재어 음량·최대 크기를 전달한다', async (t) => {
  const dir = await mkdtemp(join(tmpdir(), 'shortcut-whatif-audio-unit-'))
  t.after(() => rm(dir, { recursive: true, force: true }))
  const file = join(dir, 'preview.mp4')
  await writeFile(file, 'original')
  const calls = []
  const result = await finishWhatifAudio({ async ffmpeg(args) {
    calls.push(args)
    if (args.at(-1).endsWith('whatif-normalized.mp4')) { await writeFile(args.at(-1), 'normalized'); return { stderr: '' } }
    if (args.some(arg => arg.includes('silencedetect='))) return { stderr: 'silence_end: 52.4998 | silence_duration: 1.9998' }
    return { stderr: 'info\n' + JSON.stringify({ input_i: '-14.1', input_tp: '-1.3', input_lra: '1', input_thresh: '-24', target_offset: '.1' }) }
  } }, { ...context(), jobDir: dir }, file, expandWhatif(story(), 60))
  assert.deepEqual(result, { integratedLufs: -14.1, truePeakDbtp: -1.3, silence: true })
  assert.equal(await readFile(file, 'utf8'), 'normalized')
  const filter = calls[1][calls[1].indexOf('-af') + 1]
  assert.match(filter, /between\(t,50.5,52.5\)/u)
  assert.equal(filter.split('aeval=').length, 3, '소리 보정 앞뒤에 전체 무음 적용')
  assert.match(filter, /measured_I=-14.1/u)
  assert.match(filter, /aresample=96000,alimiter=limit=0.794328:level=0/u)
  assert.match(whatifSilenceFilter(50), /between\(t,48,50\)/u)
  assert.throws(() => loudnessReport('input unavailable'))
})

test('올릴 글 3개는 이야기의 두 선택지로 끝나며 AI가 없거나 틀리면 기본 글을 쓴다', async () => {
  const original = story(), fallback = whatifCaptions(original)
  assert.equal(fallback.length, 3)
  for (const text of fallback) {
    assert.ok(text.endsWith(original.ending))
    assert.match(text, /100명/u)
    assert.match(text, /가정/u)
  }
  assert.deepEqual(await generateWhatifCaptions(original, undefined, context()), fallback)
  const config = { priority: ['openai-api'], model: () => 'fixture', providers: [{ id: 'openai-api', detect: async () => ({ available: true }), complete: async () => ({ text: JSON.stringify(fallback.map((text) => `새 이야기\n${text}`)) }) }] }
  assert.match((await generateWhatifCaptions(original, config, context()))[0], /^새 이야기/u)
  config.providers[0].complete = async () => ({ text: '[]' })
  assert.deepEqual(await generateWhatifCaptions(original, config, context()), fallback)
})

test('네 단계와 그래픽 오류 안내를 유지하고 잘못된 작업은 결과 화면으로 넘기지 않는다', async () => {
  assert.deepEqual(ko.whatifSteps, ['주제', '이야기 확인', '미리보기', '완성'])
  assert.equal(ko.comingSoon, '곧 나와요')
  assert.match(ko.errors.gpu_unavailable, /이 컴퓨터에서는 3D 장면을 그릴 수 없어요/u)
  const { api } = fake('gpu_unavailable')
  await assert.rejects(requestWhatifStory(api, 'project', input, () => {}, async () => {}), { code: 'gpu_unavailable' })
  assert.deepEqual(whatifVisualChecks(expandWhatif(story(), 60)), { title: true, counter: true, contrast: true })
  const bad = story(); delete bad.beats[0].centerTitle
  assert.equal(whatifVisualChecks(expandWhatif(bad, 60)).title, false)
})

test('엔진은 편집 이야기의 형식·규칙을 2초 이내 검증하며 계획을 저장하지 않는다', async () => {
  const { workflowRoute } = require('../src/main/engine/workflow.ts')
  const { invokeEngineRoute } = require('../src/main/engine/transport.ts')
  const id = '01' + 'A'.repeat(24)
  const route = workflowRoute({}, (value) => assert.equal(value, id), catalog)
  const validate = (body) => invokeEngineRoute(route, 'POST', `/v1/projects/${id}/whatif-validate`, body)
  const started = performance.now()
  const valid = await validate({ story: story(), seconds: 60 })
  assert.equal(valid.status, 200)
  assert.deepEqual(valid.body.plan, expandWhatif(story(), 60))
  for (const body of [null, { story: {}, seconds: 60 }, { story: story(), seconds: 44 },
    { story: { ...story(), extra: true }, seconds: 60 }, { story: story(), seconds: '60' },
    { story: editWhatifBeat(story(), 1, { t: 1 }), seconds: 60 }]) {
    const response = await validate(body)
    assert.equal(response.status, 400)
    assert.equal(response.body.error.code, 'invalid_input')
    assert.ok(response.body.error.message)
  }
  assert.ok(performance.now() - started < 2000)
})

test('UI 가짜 엔진의 실제 경로로 주제·이야기·검증·미리보기·완성을 처리한다', async () => {
  const { resolve, dirname } = require('node:path')
  const { createRequire } = require('node:module')
  const { runInNewContext } = require('node:vm')
  const file = resolve(__dirname, '../../../tools/ui/fake-engine.cjs')
  const load = createRequire(file), handlers = new Map()
  // Only Electron's shell is replaced; every fake-engine route runs unchanged.
  const shell = { app: { whenReady: () => new Promise(() => {}), on() {} },
    ipcMain: { handle: (name, handler) => handlers.set(name, handler) },
    protocol: { registerSchemesAsPrivileged() {} } }
  runInNewContext(await readFile(file, 'utf8'), {
    require: (name) => name === 'electron' ? shell : load(name), __dirname: dirname(file), process,
  }, { filename: file })
  const bridge = { api: { request: (method, path, body) => handlers.get('shortcut:api:request')(null, method, path, body) } }
  const api = workflowApi(bridge)
  const { jobId } = await api.request('POST', '/v1/whatif/topics', { provider: 'rules' })
  assert.equal((await api.wait(jobId, () => {})).topics.length, 5)
  const result = await requestWhatifStory(api, 'project', input, () => {}, async () => {})
  const edited = editWhatifBeat(result.plan.whatif, 1, { caption: '가짜 엔진에서도 고친 문구입니다.' })
  await assert.rejects(saveWhatifEdits(api, 'project', { ...edited, counter: { ...edited.counter, unit: '가'.repeat(21) } }, 60), { code: 'invalid_input' })
  const saved = await saveWhatifEdits(api, 'project', edited, 60)
  const latest = await api.request('GET', '/v1/projects/project/plans/latest')
  assert.equal(latest.plan.whatif.beats[1].caption, edited.beats[1].caption)
  for (const type of ['preview', 'render']) {
    const job = await api.start('project', type, { planId: saved.planId, mode: 'video' })
    assert.ok(job.artifacts.some(({ kind }) => kind === 'video'))
    assert.equal(job.captions.length, 3)
    assert.equal(job.whatifChecks.silence, true)
  }
})

test('무음 1.9998초를 허용하되 짧거나 반전과 떨어진 무음은 거부', () => {
  const { hasWhatifSilence } = require('../src/main/engine/render/whatif-audio.ts')
  assert.equal(hasWhatifSilence('silence_end: 52.5 | silence_duration: 1.9998', 52.5), true)
  assert.equal(hasWhatifSilence('silence_end: 52.5 | silence_duration: 1.9', 52.5), false)
  assert.equal(hasWhatifSilence('silence_end: 51.5 | silence_duration: 2', 52.5), false)
  assert.equal(hasWhatifSilence('silence_end: 53.5 | silence_duration: 2', 52.5), false)
})

test('AAC 저장 뒤 피크가 넘으면 재보정하고 음량 기준 밖의 결과를 거부', async t => {
  const directory = await mkdtemp(join(tmpdir(), 'shortcut-aac-peak-'))
  t.after(() => rm(directory, { recursive: true, force: true }))
  for (const finalLufs of [-14.5, -16]) {
    const file = join(directory, 'out.mp4')
    await writeFile(file, 'original')
    let measurements = 0
    const filters = []
    const operation = finishWhatifAudio({ async ffmpeg(args) {
      const filter = args[args.indexOf('-af') + 1]
      filters.push(filter)
      if (args.at(-1).endsWith('whatif-normalized.mp4')) {
        await writeFile(args.at(-1), 'encoded')
        return { stderr: '' }
      }
      if (filter.includes('silencedetect=')) return { stderr: 'silence_end: 52.5 | silence_duration: 1.9998' }
      measurements++
      return { stderr: JSON.stringify({ input_i: measurements === 3 ? finalLufs : -14.1,
        input_tp: measurements === 2 ? -0.7 : -1.5, input_lra: 1, input_thresh: -24, target_offset: 0 }) }
    } }, { ...context(), jobDir: directory }, file, expandWhatif(story(), 60))
    if (finalLufs === -16) await assert.rejects(operation, /기준을 벗어났어요/u)
    else assert.equal((await operation).truePeakDbtp, -1.5)
    assert.ok(filters.some(filter => filter.startsWith('volume=-0.8dB,')))
    assert.equal(measurements, 3)
  }
})
