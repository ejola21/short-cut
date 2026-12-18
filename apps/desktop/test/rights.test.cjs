const { test } = require('node:test')
const assert = require('node:assert/strict')
const { mkdtemp, readFile, rm } = require('node:fs/promises')
const { join } = require('node:path')
const { tmpdir } = require('node:os')
const { checkRights, youtubeId, isoDuration, lengthWarning, appendRightsRecord, rightsCheckHandler, rightsFile, requireRights } = require('../src/main/engine/overseas/rights.ts')
const { enginePaths } = require('../src/main/engine/paths.ts')
const { Store } = require('../src/main/engine/store.ts')
const { JobQueue } = require('../src/main/engine/queue.ts')
const { createRouter } = require('../src/main/engine/router.ts')
const { writeJson, readJson } = require('../src/main/engine/files.ts')
const { composeCredentials } = require('../src/main/engine/compose/credentials.ts')
const { createDesktopSettings } = require('../src/main/engine/settings-ui.ts')
const fixture = (name) => readFile(join(__dirname, 'fixtures/rights', name), 'utf8')
const url = 'https://www.youtube.com/watch?v=l75qs341tWw'
const recorded = (name, requests = [], key) => ({ getKey: async () => key, fetch: async (...args) => { requests.push(args); return new Response(await fixture(name)) } })
async function temp(t) { const dir = await mkdtemp(join(tmpdir(), 'rights-')); t.after(() => rm(dir, { recursive: true, force: true })); return dir }
async function finish(store, id) {
  for (let i = 0; i < 300; i++) { const job = store.getJob(id); if (!['working', 'input_required'].includes(job.status)) return job; await new Promise((r) => setTimeout(r, 5)) }
  throw Error('timeout')
}
test('watch·shorts·youtu.be는 같은 ID, 다른 호스트·주소·사용자정보 차단', () => {
  for (const value of [url, 'https://youtube.com/shorts/l75qs341tWw', 'https://youtu.be/l75qs341tWw?t=3', 'https://m.youtube.com/watch?v=l75qs341tWw']) assert.equal(youtubeId(value), 'l75qs341tWw')
  for (const value of ['https://youtube.com.evil/watch?v=l75qs341tWw', 'file:///etc/passwd', 'https://evil@youtube.com/watch?v=l75qs341tWw', 'https://youtube.com/watch?v=bad', 'https://youtube.com:444/watch?v=l75qs341tWw']) assert.equal(youtubeId(value), undefined)
  assert.equal(isoDuration('P1DT2H3M4.5S'), 93784.5)
  assert.equal(isoDuration('wrong'), undefined)
})
test('API 녹화 CC·표준, 공개 HTML 녹화 CC·표준 판별', async () => {
  for (const [name, allowed, key] of [['api-cc.json', true, 'secret-key'], ['api-standard.json', false, 'secret-key'], ['watch-cc.html', true], ['watch-standard.html', false]]) {
    const requests = [], result = await checkRights({ url }, recorded(name, requests, key))
    assert.equal(result.allowed, allowed, name)
    assert.equal(requests.length, 1)
    assert.equal(requests[0][1].redirect, 'error')
    assert.equal(requests[0][0].startsWith(key ? 'https://www.googleapis.com/youtube/v3/videos?part=status,snippet,contentDetails' : url), true)
    assert.ok(!JSON.stringify(result).includes('secret-key'))
    if (allowed) { assert.equal(result.license, 'CC BY'); assert.equal(result.rights.durationSec, 72); assert.equal(result.rights.author, '원작자'); assert.equal(result.rights.url, url) }
  }
})
test('own 근거 필수, 지원하지 않는 주소는 네트워크 호출 없음', async () => {
  const fetch = async () => assert.fail('unexpected network')
  assert.equal((await checkRights({ own: true, note: '직접 촬영' }, { fetch })).license, 'own')
  await assert.rejects(checkRights({ own: true, note: '  ' }, { fetch }), /근거/)
  assert.equal((await checkRights({ url: 'https://example.com/video' }, { fetch })).allowed, false)
})
test('확인 실패·키 포함 예외·메타데이터 없음은 잠금 유지, 키 유출 없음', async () => {
  for (const fetch of [async () => { throw Error('https://example.com?key=private') }, async () => new Response('{}'), async () => new Response('', { status: 403 })]) {
    const result = await checkRights({ url }, { getKey: async () => 'private', fetch })
    assert.equal(result.allowed, false); assert.doesNotMatch(JSON.stringify(result), /private/)
  }
})
test('CSV BOM·한국어 열·따옴표·줄바꿈·수식 방지·url+project 동시 중복 방지', async (t) => {
  const dir = await temp(t), rights = (await checkRights({ url }, recorded('api-cc.json', [], 'key'))).rights
  rights.title = '=위험,"제목"\n두 줄'
  await Promise.all([appendRightsRecord(dir, 'project1', rights), appendRightsRecord(dir, 'project1', rights)])
  const once = await readFile(join(dir, '권리기록.csv'), 'utf8')
  assert.equal(once.charCodeAt(0), 0xFEFF)
  assert.match(once, /"날짜","링크","원작자","제목","라이선스","확인 방법","프로젝트","메모"/)
  assert.match(once, /"'=위험,""제목""\n두 줄"/)
  await appendRightsRecord(dir, 'project1', rights)
  assert.equal(await readFile(join(dir, '권리기록.csv'), 'utf8'), once)
  await appendRightsRecord(dir, 'project2', rights)
  assert.equal((await readFile(join(dir, '권리기록.csv'), 'utf8')).split(url).length, 3)
})
test('길이 차이 3초 경계와 링크 길이 없는 own', () => {
  assert.equal(lengthWarning(75, { durationSec: 72 }), undefined)
  assert.match(lengthWarning(75.01, { durationSec: 72 }), /3초/)
  assert.match(lengthWarning(68.99, { durationSec: 72 }), /3초/)
  assert.equal(lengthWarning(10, {}), undefined)
})
test('라우터 2초 이내 jobId·결과·재시작 보존·공통 잠금·own 예외·설정 결과 폴더', async (t) => {
  const dir = await temp(t), paths = enginePaths(dir), store = await Store.load(paths)
  const project = await store.createProject({ kind: 'reel', flow: 'overseas' })
  const outputDir = join(dir, 'results'); await writeJson(paths.uiSettings, { outputDir })
  let selected = 'api-standard.json'
  const handler = rightsCheckHandler(store, { getKey: async () => 'key', fetch: async () => {
    return new Response(await fixture(selected))
  } })
  const dummy = ['analyze', 'compose', 'render', 'preview'].map((type) => ({ type, lane: 'analysis', inputSchema: { type: 'object' }, run: async () => ({ artifacts: [] }) }))
  const queue = new JobQueue(store, { handlers: [handler, ...dummy] }); t.after(() => queue.stop())
  for (const type of ['analyze', 'compose', 'overseas-script', 'render', 'preview']) await assert.rejects(queue.start({ projectId: project.id, type, input: {} }), (e) => e.code === 'rights_required')
  const unmarked = await store.createProject({ kind: 'reel' })
  await assert.rejects(queue.start({ projectId: unmarked.id, type: 'overseas-script', input: {} }), (e) => e.code === 'rights_required')
  const route = createRouter(store, queue, 'test', async () => ({}))
  const start = async (input) => route({ method: 'POST', url: new URL(`http://local/v1/projects/${project.id}/rights-check`), body: input })
  await assert.rejects(start({ own: true, note: '  ' }))
  const started = performance.now(), response = await start({ url })
  assert.equal(response.status, 202); assert.ok(performance.now() - started < 2000)
  const denied = await finish(store, response.body.jobId)
  assert.equal(denied.rightsCheck.allowed, false)
  await assert.rejects(queue.start({ projectId: project.id, type: 'analyze', input: {} }), /먼저 원본/)
  const own = await finish(store, (await start({ own: true, note: '원작자 메일 허락' })).body.jobId)
  assert.equal(own.status, 'completed'); assert.equal(own.rightsCheck.rights.url, url)
  assert.equal((await requireRights(paths, project.id)).note, '원작자 메일 허락')
  assert.match(await readFile(join(outputDir, '권리기록.csv'), 'utf8'), /원작자 메일 허락/)
  const result = await route({ method: 'GET', url: new URL(`http://local/v1/jobs/${own.id}/result`) })
  assert.equal(result.body.allowed, true)
  assert.equal((await Store.load(paths)).getProject(project.id).flow, 'overseas')
  assert.equal((await finish(store, (await queue.start({ projectId: project.id, type: 'analyze', input: {} })).id)).status, 'completed')
  selected = 'api-cc.json'
  const cc = await finish(store, (await start({ url })).body.jobId)
  assert.equal(cc.rightsCheck.allowed, true)
  selected = 'api-standard.json'
  const pending = await start({ url })
  await assert.rejects(queue.start({ projectId: project.id, type: 'render', input: {} }), /먼저 원본/)
  await finish(store, pending.body.jobId)
  await assert.rejects(requireRights(paths, project.id))
  assert.equal((await readJson(rightsFile(paths, project.id))).allowed, false)
})
test('YouTube 키는 기존 암호화 보관함과 설정 저장 경로 사용', async (t) => {
  const paths = enginePaths(await temp(t))
  const credentials = composeCredentials(paths.composeCredentials, { usable: () => true, encrypt: (text) => Buffer.from(text.split('').reverse().join('')), decrypt: (buffer) => buffer.toString().split('').reverse().join('') })
  const settings = await createDesktopSettings(paths, '/tmp/results', credentials, false)
  await settings.route({ method: 'PUT', url: new URL('http://local/v1/keys/youtube-data-api'), body: { key: 'youtube-private-key' } })
  assert.equal(await credentials.get('youtube-data-api'), 'youtube-private-key')
  assert.doesNotMatch(await readFile(paths.composeCredentials.file, 'utf8'), /youtube-private-key/)
  await credentials.set('youtube-data-api', undefined)
  assert.equal(await credentials.get('youtube-data-api'), undefined)
})
test('CC 문구를 제목·설명에 쓴 표준 영상은 허용되지 않음', async () => {
  const html = (await fixture('watch-standard.html')).replace('표준 영상', 'Creative Commons Attribution license (reuse allowed)')
  assert.equal((await checkRights({ url }, { fetch: async () => new Response(html) })).allowed, false)
})
test('분석 오디오 단계에서 파일의 실제 길이 경고를 작업에 저장', async (t) => {
  const { writeFile } = require('node:fs/promises')
  const { analyzeHandler } = require('../src/main/engine/analysis/analyze.ts')
  const dir = await temp(t), paths = enginePaths(dir), store = await Store.load(paths)
  const source = join(dir, 'source.mp4'); await writeFile(source, 'fixture')
  const project = await store.createProject({ kind: 'reel', flow: 'overseas', sourcePath: source })
  await writeJson(rightsFile(paths, project.id), await checkRights({ url }, recorded('api-cc.json', [], 'key')))
  const tools = {
    ffprobe: async (args) => ({ stdout: args.includes('stream=codec_type,codec_name') ? '{"streams":[]}' : args.includes('a:0') ? '0' : JSON.stringify({ streams: [{ width: 1080, height: 1920, avg_frame_rate: '30/1', r_frame_rate: '30/1' }], format: { duration: '80' } }) }),
    ffmpeg: async (args) => { await writeFile(args.at(-1), 'audio'); return { stdout: '' } },
  }
  const queue = new JobQueue(store, { handlers: [analyzeHandler(store, tools, () => '')] }); t.after(() => queue.stop())
  const job = await finish(store, (await queue.start({ projectId: project.id, type: 'analyze', input: { steps: ['audio'] } })).id)
  assert.equal(job.status, 'completed', JSON.stringify(job.error))
  assert.match(job.warnings[0], /3초/)
})
test('기다리는 권리 재확인이 있으면 앞선 성공으로 잠금이 풀리지 않음', async (t) => {
  const paths = enginePaths(await temp(t)), store = await Store.load(paths), project = await store.createProject({ kind: 'reel' })
  let entered, release
  const waiting = new Promise((resolve) => { entered = resolve })
  const hold = new Promise((resolve) => { release = resolve })
  const handler = rightsCheckHandler(store, { outputDir: () => join(paths.dataDirectory, 'results'), fetch: async () => { entered(); await hold; return new Response(await fixture('watch-cc.html')) } })
  const queue = new JobQueue(store, { handlers: [handler] }); t.after(() => queue.stop())
  const first = await queue.start({ projectId: project.id, type: 'rights-check', input: { url } })
  await waiting
  const second = await queue.start({ projectId: project.id, type: 'rights-check', input: { url: 'https://example.com' } })
  release()
  await finish(store, first.id); await finish(store, second.id)
  await assert.rejects(requireRights(paths, project.id))
})
