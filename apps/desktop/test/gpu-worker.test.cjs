const assert = require('node:assert/strict')
const { test } = require('node:test')
const { mkdtemp, rm, readFile } = require('node:fs/promises')
const { tmpdir } = require('node:os')
const { join } = require('node:path')
const { runInNewContext } = require('node:vm')
const { setTimeout: delay } = require('node:timers/promises')
const { renderFrames } = require('../src/main/engine/render/frame-worker.ts')
const { ko } = require('../src/renderer/strings.ko.ts')
const { workerMode, workerFlags, renderLane } = require('../src/main/engine/render/worker-mode.ts')
const { probeWebGLFrame, requireWebGL, gpuUnavailableMessage } = require('../src/main/engine/render/webgl-probe.ts')
const { enginePaths } = require('../src/main/engine/paths.ts')
const { Store } = require('../src/main/engine/store.ts')
const { JobQueue } = require('../src/main/engine/queue.ts')
const { renderHandler } = require('../src/main/engine/render/render-job.ts')
const { previewHandler } = require('../src/main/engine/render/preview-job.ts')
const { savePlan } = require('../src/main/engine/render/plans.ts')
const { validatePlan } = require('../src/main/engine/render/validate-plan.ts')

async function scratch(t) {
  const dir = await mkdtemp(join(tmpdir(), 'shortcut-gpu-'))
  t.after(() => rm(dir, { force: true, recursive: true }))
  return dir
}

test('3D가 있는 계획만 GPU 차선과 GPU 워커 플래그를 고른다', () => {
  for (const sceneId of ['three.alien-seoul', 'three/alien-seoul']) assert.equal(renderLane({ items: [{ sceneId }] }), 'gpu')
  for (const sceneId of ['motion.m01', 'caption.basic', 'threefold.title']) assert.equal(renderLane({ items: [{ sceneId }] }), 'render')
  assert.equal(renderLane({ items: [] }), 'render')
  assert.equal(renderLane({ items: [{ sceneId: 'caption.basic' }, { sceneId: 'three.alien-seoul' }] }), 'gpu')
  assert.deepEqual(workerFlags('gpu'), ['--shortcut-render-worker=gpu'])
  assert.deepEqual(workerFlags('cpu'), ['--shortcut-render-worker', '--disable-gpu'])
  assert.equal(workerMode(workerFlags('gpu')), 'gpu')
  assert.equal(workerMode(workerFlags('cpu')), 'cpu')
  assert.equal(workerMode([]), undefined)
})

test('WebGL2 한 프레임 점검은 지원·읽기 실패·문맥 손실을 구별한다', () => {
  assert.equal(ko.errors.gpu_unavailable, gpuUnavailableMessage)
  for (const mode of ['ok', 'missing', 'bad-pixel', 'lost', 'error', 'throws']) {
    let clears = 0, disposed = 0
    const gl = {
      clearColor() {}, clear() { clears++ },
      readPixels(x, y, w, h, format, type, pixel) { if (mode === 'throws') throw Error(); pixel.set(mode === 'bad-pixel' ? [0, 0, 0, 0] : [255, 0, 0, 255]) },
      isContextLost: () => mode === 'lost', getError: () => mode === 'error' ? 1 : 0, NO_ERROR: 0,
      getExtension: () => ({ loseContext() { disposed++ } }),
    }
    const document = { createElement: () => ({ getContext(type) { assert.equal(type, 'webgl2'); return mode === 'missing' ? null : gl } }) }
    const result = runInNewContext(`(${probeWebGLFrame.toString()})()`, { document, Uint8Array })
    assert.equal(result, mode === 'ok')
    assert.equal(clears, mode === 'missing' ? 0 : 1)
    assert.equal(disposed, mode === 'missing' ? 0 : 1)
    if (result) assert.doesNotThrow(() => requireWebGL(result))
    else assert.throws(() => requireWebGL(result), { code: 'gpu_unavailable', message: gpuUnavailableMessage, retryable: false })
  }
})

test('Node IPC 대역으로 실제 워커 인자·프레임 규약과 GPU 오류 전달을 확인한다', async (t) => {
  const jobDir = await scratch(t)
  for (const [sceneId, fail] of [['caption.basic', false], ['three.alien-seoul', false], ['three.alien-seoul', true]]) {
    let tracked = 0, frames = 0
    const promise = renderFrames({ executable: process.execPath, appPath: join(__dirname, '../fixtures/gpu-worker.cjs') }, {
      jobDir, signal: t.signal, async warn(w) { assert.deepEqual(w, []) }, trackChild() { tracked++; return () => tracked-- },
    }, { plan: { seed: 0, output: { width: 1, height: 1 }, items: [{ id: 'test', sceneId, start: 0, end: 1, params: { fail } }] } },
    { count: 1, fps: 30 }, ({ rgba }) => { frames++; assert.equal(rgba.length, 4) })
    if (fail) await assert.rejects(promise, { code: 'gpu_unavailable', message: gpuUnavailableMessage, retryable: false, status: 503 })
    else await promise
    assert.equal(tracked, 0)
    assert.equal(frames, fail ? 0 : 1)
  }
})

test('인라인·저장된 3D 계획은 일반 렌더와 미리보기의 사전 검사에서 GPU 차선을 고른다', async (t) => {
  const paths = enginePaths(await scratch(t))
  const store = await Store.load(paths)
  const project = await store.createProject({ kind: 'reel' })
  const catalog = JSON.parse(await readFile(join(__dirname, '../../../packages/scenes/dist/catalog.json'), 'utf8'))
  const scene = catalog.scenes.find(({ kind }) => kind === 'three')
  assert.ok(scene)
  const plan = structuredClone(scene.sample)
  const validated = validatePlan(plan, catalog, { durationSec: 63, transcript: false, track: false, mask: false })
  assert.equal(validated.plan.items[0].sceneId, scene.id)
  const id = await savePlan(paths, project.id, plan)
  for (const handler of [renderHandler(paths, {}, { catalog }), previewHandler(paths, {}, { catalog })]) {
    for (const input of [{ plan }, { planId: id }]) {
      assert.equal(await handler.preflight({ ...input, outputName: '3D 시험', mode: 'video' }, project), 'gpu')
    }
  }
  const invalid = structuredClone(plan)
  invalid.items[0].end = 64
  assert.throws(() => validatePlan(invalid, catalog, { durationSec: 63 }), { code: 'invalid_input' })
})

test('GPU 차선은 한 번에 하나만 실행하고 일반 렌더는 병행하며 대기 중 취소·종료를 지원한다', async (t) => {
  const store = await Store.load(enginePaths(await scratch(t)))
  const project = await store.createProject({ kind: 'reel' })
  const gates = new Map(), seen = []
  const queue = new JobQueue(store, { handlers: [{
    type: 'render', lane: 'render', inputSchema: { type: 'object' },
    async preflight(input) { if (input.name === 'a') await delay(20); return renderLane(input.plan) },
    async run(ctx) {
      seen.push(ctx.input.name)
      await new Promise((resolve) => { gates.set(ctx.input.name, resolve); ctx.signal.addEventListener('abort', resolve, { once: true }) })
      return { artifacts: [] }
    },
  }] })
  t.after(() => queue.stop())
  const start = (name, sceneId) => queue.start({ projectId: project.id, type: 'render', input: { name, plan: { items: [{ sceneId }] } } })
  const wait = async (check) => {
    for (let i = 0; i < 500 && !check(); i++) await delay(2)
    assert.ok(check())
  }
  const [a, b, c, cpu] = await Promise.all([
    start('a', 'three.alien-seoul'), start('b', 'three.alien-seoul'),
    start('c', 'three.alien-seoul'), start('cpu', 'caption.basic'),
  ])
  await wait(() => gates.has('a') && gates.has('cpu'))
  assert.deepEqual(seen, ['a', 'cpu'])
  await queue.cancel(b.id)
  assert.equal(store.getJob(b.id).status, 'cancelled')
  gates.get('a')()
  await wait(() => gates.has('c'))
  assert.deepEqual(seen, ['a', 'cpu', 'c'])
  await wait(() => store.getJob(a.id).status === 'completed')
  assert.equal(store.getJob(cpu.id).status, 'working')
  const queued = await start('queued', 'three.alien-seoul')
  await queue.stop()
  assert.equal(store.getJob(queued.id).status, 'cancelled')
  assert.equal(store.getJob(c.id).status, 'cancelled')
})
