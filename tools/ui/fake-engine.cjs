const { app, BrowserWindow, ipcMain, protocol } = require('electron')
const { resolve } = require('node:path')
const desktop = resolve(__dirname, '../../apps/desktop')
const catalog = require('../../packages/scenes/dist/catalog.json')
const { buildGraphicPlan } = require('../../apps/desktop/src/main/engine/render/graphic-plan.ts')
const { whatifByRules, validateWhatif, expandWhatif } = require('../../apps/desktop/src/main/engine/compose/whatif.ts')
const { whatifCaptions } = require('../../apps/desktop/src/shared/whatif-delivery.ts')
const topics = require('../../apps/desktop/test/fixtures/whatif/topics-good.json')
const deck = require('../../packages/scenes/card/templates/tpl.today-expression.json')
const id = '01' + 'A'.repeat(24)
const project = { id, kind: 'reel', title: '시험 영상', createdAt: '2026-12-07', updatedAt: '2026-12-07' }
const settings = { outputDir: '/tmp', fps: 30, sfx: true, model: 'medium', look: 'clean', consentAt: null,
  priority: ['claude-cli', 'codex-cli', 'anthropic-api', 'openai-api'], showRelease020: true }
const transcript = { durationSec: 12, segments: [{ id: 's1', start: 1, end: 3, text: '한 문장을 연습해요.' }] }
const cuts = { schemaVersion: 1, sourceDurationSec: 13, keeps: [{ start: 0, end: 4 }, { start: 5, end: 13 }],
  cuts: [{ start: 4, end: 5, reason: 'silence', detail: '쉼' }], outputDurationSec: 12, params: {} }
let state = null, plan, added = false, failOnce = process.argv.includes('--fake-render-error')
let currentDeck = deck
let reframe = { applied: true, reason: 'landscape' }
const jobs = []
let fonts = { files: {}, key: '' }
const artifact = (kind, path) => ({ kind, path, bytes: 4, label: '시험 결과' })
const result = (body, status = 200) => ({ status, body })
const fail = (code, status = 400) => result({ error: { code } }, status)

protocol.registerSchemesAsPrivileged([{ scheme: 'sc-media', privileges: { standard: true, secure: true, stream: true } }])
ipcMain.handle('shortcut:desktop', (_event, request, value) => {
  if (request === 'video') return '/tmp/시험 영상.mov'
  if (request === 'list-fonts') return fonts
  if (request === 'install-font' || request === 'remove-font') {
    fonts = request === 'install-font' ? { files: { [value]: '예시 글꼴.otf' }, key: value + ':' + 'a'.repeat(64) }
      : { files: {}, key: '' }
    return { state: fonts }
  }
  return true
})
ipcMain.handle('shortcut:api:request', async (_event, method, path, input) => {
  const pathOnly = path.split('?')[0]
  if (pathOnly === '/v1/projects' && globalThis.nextUiError) {
    const code = globalThis.nextUiError
    globalThis.nextUiError = undefined
    return fail(code)
  }
  if (pathOnly === '/v1/projects') {
    if (method === 'POST') { added = true; return result(project, 201) }
    return result(added ? [project] : [])
  }
  if (path === '/v1/settings') {
    if (method === 'PUT') Object.assign(settings, input)
    return result(settings)
  }
  if (path === '/v1/catalog') return result(catalog)
  if (path === '/v1/providers') return result(settings.priority.map((id) => ({ id, status: 'ready' })))
  if (path === '/v1/health') return result({ engineVersion: require('../../apps/desktop/package.json').version,
    runtime: { models: { whisperMedium: 'ready', whisperSmall: 'ready' } } })
  if (path.startsWith('/v1/secrets/')) return result({ saved: true })
  if (path.endsWith('/ui-state')) {
    if (method === 'PUT') state = input
    return result(state)
  }
  if (path.endsWith('/analysis')) return result({ transcript, cuts, steps: {}, reframe })
  if (path.endsWith('/transcript')) {
    for (const { id, text } of input.segments) transcript.segments.find((item) => item.id === id).text = text
    return result(transcript)
  }
  if (method === 'POST' && (path === '/v1/whatif/topics' || path.endsWith('/whatif-story'))) {
    const job = { id: `job-${jobs.length}`, status: 'completed', progress: { stage: 'completed', percent: 100 }, projectId: id,
      type: path.endsWith('/topics') ? 'whatif-topics' : 'whatif-story', input, artifacts: [] }
    if (job.type === 'whatif-topics') job.topics = topics
    else {
      plan = expandWhatif(whatifByRules(input), input.seconds)
      job.planId = 'saved-plan'
    }
    jobs.push(job)
    return result({ jobId: job.id }, 202)
  }
  if (path.endsWith('/whatif-validate') && method === 'POST') {
    globalThis.whatifValidationCalls = (globalThis.whatifValidationCalls ?? 0) + 1
    try { return result({ plan: expandWhatif(validateWhatif(input.story, catalog, input.seconds), input.seconds) }) }
    catch (error) { return result({ error: { code: error.code, message: error.message } }, error.status ?? 500) }
  }
  if (path.endsWith('/plans') && method === 'POST') { plan = input; return result({ id: 'saved-plan' }, 201) }
  if (path.endsWith('/graphic-plan') && method === 'POST') {
    plan = buildGraphicPlan(input, catalog)
    return result({ planId: 'saved-plan', plan }, 201)
  }
  if (path.endsWith('/plans/latest')) return result({ id: 'saved-plan', plan })
  if (path.endsWith('/decks') && method === 'POST') { currentDeck = input; return result({ id: 'saved-deck' }, 201) }
  if (path.endsWith('/decks/latest')) return result({ id: 'saved-deck', deck: currentDeck })
  if (pathOnly === '/v1/jobs' && method === 'GET') return result(jobs)
  if (pathOnly === '/v1/jobs' && method === 'POST') {
    if (input.type === 'render' && failOnce) { failOnce = false; return fail('runtime_missing', 503) }
    const job = { id: `job-${jobs.length}`, status: 'completed', progress: { stage: 'completed', percent: 100 }, ...input, artifacts: [] }
    if (job.type === 'analyze') {
      reframe = job.input.reframe === false ? { applied: false, reason: 'disabled' } : { applied: true, reason: 'landscape' }
    } else if (job.type === 'compose') {
      if (job.input.target === 'cardnews') job.deckId = 'saved-deck'
      else job.planId = 'saved-plan'
    } else if (job.type === 'preview') {
      job.fontKey = fonts.key
      const legacy = globalThis.nextLegacyContact
      if (job.input.mode === 'stills') globalThis.nextLegacyContact = false
      job.artifacts = job.input.mode === 'stills' ? [
        ...[3, 8].map((timeSec, index) => ({ ...artifact('image', `/still-${index}.png`), ...(!legacy && { timeSec }) })),
        artifact('image', '/contact.jpg'),
      ] : [artifact('video', '/preview.mp4')]
    } else if (job.type === 'render') {
      job.artifacts = [artifact('video', '/final.mp4'), artifact('image', '/poster.jpg')]
    } else if (job.type === 'cardnews') {
      job.artifacts = [...currentDeck.slides.map((_, index) => artifact('image', `/0${index + 1}.png`)),
        artifact('image', '/한눈에보기.jpg'), artifact('text', '/caption.txt')]
    }
    if (plan?.whatif && ['preview', 'render'].includes(job.type)) {
      job.whatifChecks = { silence: true, integratedLufs: -14, truePeakDbtp: -1.2 }
      job.captions = whatifCaptions(plan.whatif)
      if (job.type === 'preview') job.artifacts.push(...[0, 1, 2].map((timeSec) => ({ ...artifact('image', `/still-${timeSec}.png`), timeSec })))
    }
    jobs.push(job)
    return result(job, 202)
  }
  if (path.startsWith('/v1/jobs/')) {
    const job = jobs.find(({ id }) => id === path.split('/').at(-1))
    return job ? result(job) : fail('not_found', 404)
  }
  return fail('not_found', 404)
})
function silentPreview() {
  const size = 12 * 8000 * 2
  const wav = Buffer.alloc(44 + size)
  wav.write('RIFF')
  wav.writeUInt32LE(36 + size, 4)
  wav.write('WAVEfmt ', 8)
  wav.writeUInt32LE(16, 16)
  wav.writeUInt16LE(1, 20)
  wav.writeUInt16LE(1, 22)
  wav.writeUInt32LE(8000, 24)
  wav.writeUInt32LE(16000, 28)
  wav.writeUInt16LE(2, 32)
  wav.writeUInt16LE(16, 34)
  wav.write('data', 36)
  wav.writeUInt32LE(size, 40)
  return wav
}

app.whenReady().then(async () => {
  const clip = silentPreview()
  protocol.handle('sc-media', (request) => {
    const path = new URL(request.url).searchParams.get('path')
    if (path === '/contact.jpg') return new Response(
      '<svg xmlns="http://www.w3.org/2000/svg" width="540" height="480"><rect width="540" height="480" fill="#f0f0f0"/></svg>',
      { headers: { 'Content-Type': 'image/svg+xml' } })
    if (path === '/preview.mp4') return new Response(clip, { headers: { 'Content-Type': 'audio/wav', 'Content-Length': String(clip.length) } })
    return new Response(null, { status: 404 })
  })
  const window = new BrowserWindow({ width: 980, height: 760, show: false, webPreferences: {
    sandbox: true, contextIsolation: true, preload: resolve(desktop, 'out/preload/index.js'),
  } })
  await window.loadFile(resolve(desktop, 'out/renderer/index.html'))
})
app.on('window-all-closed', () => app.quit())
