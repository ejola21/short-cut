const assert = require('node:assert/strict')
const { mkdtemp, mkdir, readFile, rm, writeFile } = require('node:fs/promises')
const { tmpdir } = require('node:os')
const { join } = require('node:path')
const { test } = require('node:test')
const { enginePaths } = require('../src/main/engine/paths.ts')
const { prepareRenderPlan, readPlan } = require('../src/main/engine/render/plans.ts')
const { validatePlan } = require('../src/main/engine/render/validate-plan.ts')
const { workflowRoute } = require('../src/main/engine/workflow.ts')
const { applySet } = require('../../../packages/scenes/_sets/apply.mjs')

const overlay = (id, options = { type: 'object' }, other = {}) => ({
  id, kind: 'overlay', layerHint: 'front', needs: [], options, ...other,
})
const create = (items) => ({
  schemaVersion: 1, kind: 'reel', seed: 7, output: { width: 1080, height: 1920 },
  source: { kind: 'analysis', path: '이전 원본.mp4', durationSec: 90 }, items,
})
const item = (sceneId, fields = {}) => ({ id: sceneId, sceneId, start: 0, end: 2, params: {}, ...fields })
const analyze = { durationSec: 10, transcript: true, track: true }
const assertKorean = (messages) => assert.ok(messages.length && messages.every((warning) => /[가-힣]/.test(warning)))

test('릴리컷 세트를 영상 길이에 맞추고 번호의 장면과 함께 쓸 효과를 연결한다', async () => {
  const catalog = JSON.parse(await readFile(join(__dirname, '../../../packages/scenes/dist/catalog.json'), 'utf8'))
  for (const [legacyId, sceneId] of [['R40', 'motion.m23'], ['R91', 'motion.m21'], ['R101', 'motion.m29']]) {
    assert.deepEqual(catalog.scenes.filter(({ presets }) => presets?.some((preset) => preset.legacyId === legacyId))
      .map(({ id }) => id), [sceneId])
  }
  for (const durationSec of [3, 10, 60]) {
    const base = create([])
    base.source.durationSec = durationSec
    for (const set of catalog.sets) {
      const applied = applySet(base, set, catalog.scenes)
      const checked = validatePlan(applied, catalog, { ...analyze, durationSec, mask: true })
      assert.equal(checked.plan.items.some(({ end }) => end > durationSec), false)
      assert.equal(checked.plan.items.filter(({ speed }) => speed === 'fast').every(({ start, end }) => end - start <= 2), true)
      assert.deepEqual(checked.warnings, [], set.id)
    }
  }
  const plan = create([])
  plan.source.durationSec = 10
  const check = (id) => validatePlan(applySet(plan, catalog.sets.find((set) => set.id === id), catalog.scenes),
    catalog, { ...analyze, mask: true }).plan.items
  assert.equal(check('S6').some(({ sceneId, params }) => sceneId === 'camera.zoom-in' && params.motion === 'shoulder'), true)
  assert.equal(check('S13').find(({ sceneId }) => sceneId === 'grade.moody').end, 3.5)
  assert.ok(check('S16').some(({ sceneId, presetId, start, end, stills }) =>
    sceneId === 'cta.follow' && presetId === 'card' && start === 8 && end === 10 && stills[0].crop === 'face'))
  assert.ok(check('S18').some(({ sceneId, start, end, layer }) =>
    sceneId === 'full.compare-panels' && start === 5 && end === 8.5 && layer === 'front'))
  const slide = applySet(plan, catalog.sets.find(({ id }) => id === 'S12'), catalog.scenes)
  const shot = slide.items.find(({ sceneId }) => sceneId === 'prop.photo')
  shot.presetId = 'slide-side'
  shot.params.pos = 'side'
  assert.ok(validatePlan(slide, catalog, { ...analyze, mask: true }).plan.items.some(({ sceneId, params, start, end }) =>
    sceneId === 'camera.zoom-in' && params.motion === 'photo-side' && start === 3 && end === 6))
  const { resolveLayouts } = require('../src/main/engine/render/layout.ts')
  const { layouts } = resolveLayouts(slide, catalog, { segments: [] }, [], 30)
  assert.deepEqual(layouts[0].map(({ start, end }) => [start, end]), [[0, 1.5], [1.5, 3]])
})

test('세트 적용 API가 원본 구성을 보존하고 현재 분석 길이로 새 구성을 저장한다', async (t) => {
  const catalog = JSON.parse(await readFile(join(__dirname, '../../../packages/scenes/dist/catalog.json'), 'utf8'))
  const directory = await mkdtemp(join(tmpdir(), 'short-cut-set-plan-'))
  t.after(() => rm(directory, { recursive: true, force: true }))
  const paths = enginePaths(directory)
  const projectId = '01K8M000000000000000000001'
  const projectUrl = 'http://127.0.0.1/v1/projects/' + projectId
  const route = workflowRoute(paths, () => ({}), catalog)
  const post = (path, body) => route({ method: 'POST', url: new URL(projectUrl + path), body })
  await assert.rejects(post('/set-plan', { setId: 'S11' }), { status: 400 })
  await mkdir(paths.project(projectId).analysis, { recursive: true })
  await writeFile(paths.analysisFile(projectId, 'transcript.json').file, JSON.stringify({ durationSec: 20, segments: [] }))
  await assert.rejects(post('/set-plan', { setId: 'S23' }), { status: 404 })
  const base = { ...create([]), theme: { preset: 'friendly' }, sfx: false }
  const original = await post('/plans', base)
  const result = await post('/set-plan', { setId: 's11', planId: original.body.id })
  assert.equal(result.status, 201)
  assert.notEqual(result.body.planId, original.body.id)
  assert.equal(result.body.plan.source.durationSec, 20)
  assert.equal(result.body.plan.theme.preset, 'friendly')
  assert.equal(result.body.plan.sfx, false)
  assert.deepEqual(result.body.plan.items.map(({ sceneId, start, end }) => [sceneId, start, end]), [
    ['caption.pop', 0, 20], ['title.pill', 0, 7], ['fx.counter', 13, 16.6], ['cta.follow', 16.6, 20],
  ])
  assert.deepEqual((await readPlan(paths, projectId, original.body.id)).plan, base)
  assert.equal((await readPlan(paths, projectId)).id, result.body.planId)
})

test('규칙 1: 구조가 맞으면 기본 30 fps와 명시 60 fps를 사용하고 잘못된 계획은 거부한다', () => {
  const catalog = { scenes: [overlay('fx.allowed')] }
  const plan = create([item('fx.allowed')])
  assert.equal(validatePlan(plan, catalog, analyze).plan.output.fps, 30)
  assert.equal(plan.output.fps, undefined)
  assert.equal(validatePlan({ ...plan, output: { ...plan.output, fps: 60 } }, catalog, analyze).plan.output.fps, 60)
  assert.throws(() => validatePlan({ ...plan, output: { ...plan.output, fps: 15 } }, catalog, analyze), {
    status: 400, code: 'invalid_input',
  })
})

test('규칙 2: 카탈로그에 있는 장면만 남기고 원래 그리기 순서를 유지한다', () => {
  const catalog = { scenes: [overlay('fx.allowed', undefined, { layerHint: 'behind' })] }
  const input = create([item('fx.allowed'), item('fx.unknown'), item('fx.allowed', { id: 'last', layer: 'front' })])
  const { plan, warnings } = validatePlan(input, catalog, analyze)
  assert.deepEqual(plan.items.map(({ id, layer }) => [id, layer]), [['fx.allowed', 'behind'], ['last', 'front']])
  assertKorean(warnings)
  assert.equal(validatePlan(create([item('fx.allowed')]), catalog, analyze).warnings.length, 0)
})

test('규칙 3: 옵션을 채우고 고치며 해결할 수 없는 필수 옵션이 있는 장면은 버린다', () => {
  const properties = {
    size: { type: 'number', default: 2 }, text: { type: 'string' }, position: { enum: ['top'], default: 'top' },
    optional: { type: 'boolean' },
  }
  const catalog = { scenes: [overlay('fx.options', { type: 'object', properties, required: ['text'] })] }
  const input = create([
    item('fx.options', { id: 'valid', params: { text: '문구', size: 3, position: 'top' } }),
    item('fx.options', { id: 'fixed', params: { text: '문구', size: '큰 값', extra: 5, optional: 7 } }),
    item('fx.options', { id: 'dropped', params: { text: 5 } }),
  ])
  const { plan, warnings } = validatePlan(input, catalog, analyze)
  assert.deepEqual(plan.items.map(({ id, params }) => [id, params]), [
    ['valid', { text: '문구', size: 3, position: 'top' }],
    ['fixed', { text: '문구', size: 2, position: 'top' }],
  ])
  assert.equal(warnings.length, 6)
  assertKorean(warnings)
  assert.equal(input.items[1].params.size, '큰 값')
})

test('규칙 4: 컷 영상 시간에 맞춰 자르고 뒤집혔거나 너무 짧은 항목을 버린다', () => {
  const catalog = { scenes: [overlay('fx.time')] }
  const result = validatePlan(create([
    item('fx.time', { id: 'minimum', start: 0.85, end: 1 }),
    item('fx.time', { id: 'clamped', start: 9, end: 50 }),
    item('fx.time', { id: 'short', start: 9.9, end: 12 }),
    item('fx.time', { id: 'reversed', start: 5, end: 4 }),
  ]), catalog, analyze)
  assert.deepEqual(result.plan.items.map(({ id, end }) => [id, end]), [['minimum', 1], ['clamped', 10]])
  assertKorean(result.warnings)
})

test('규칙 5: 필요한 대본·얼굴 추적 정보가 없는 장면을 버린다', () => {
  const catalog = { scenes: [overlay('caption.basic', undefined, { needs: ['transcript', 'track'] })] }
  const raw = create([item('caption.basic')])
  assert.equal(validatePlan(raw, catalog, analyze).plan.items.length, 1)
  for (const missing of ['transcript', 'track']) {
    const { plan, warnings } = validatePlan(raw, catalog, { ...analyze, [missing]: false })
    assert.equal(plan.items.length, 0)
    assertKorean(warnings)
  }
})

test('규칙 6: 겹치는 카메라에서 뒤 항목만 밀고 잘린 뒤 너무 짧으면 버린다', () => {
  const catalog = { scenes: [
    overlay('camera.zoom', undefined, { kind: 'camera' }), overlay('fx.allowed'),
  ] }
  const camera = (id, start, end) => item('camera.zoom', { id, start, end })
  const overlap = create([camera('second', 1, 3), item('fx.allowed'), camera('first', 0, 2), camera('drop', 2.5, 3.05)])
  const { plan, warnings } = validatePlan(overlap, catalog, analyze)
  assert.deepEqual(plan.items.map(({ id, start, end }) => [id, start, end]), [
    ['second', 2, 3], ['fx.allowed', 0, 2], ['first', 0, 2],
  ])
  assertKorean(warnings)
  assert.equal(validatePlan(create([camera('first', 0, 2), camera('next', 2, 3)]), catalog, analyze).warnings.length, 0)
})

test('preview와 render가 원본 계획을 새 ID로 저장하고 검증본 및 경고를 남긴다', async (t) => {
  const root = await mkdtemp(join(tmpdir(), 'short-cut-plans-'))
  t.after(() => rm(root, { recursive: true, force: true }))
  const paths = enginePaths(root)
  const projectId = '01K8M000000000000000000001'
  const id = '01K8M000000000000000000002'
  const job = { projectId, id }
  const warnings = []
  const ctx = { job, signal: new AbortController().signal, warn: async (values) => warnings.push(...values) }
  const raw = create([item('fx.unknown')])
  const catalog = { scenes: [] }
  const preview = { ...ctx, input: { plan: raw, mode: 'stills' } }
  await assert.rejects(prepareRenderPlan(paths, preview, 'preview', catalog, analyze), { status: 400 })
  await mkdir(paths.project(projectId).analysis, { recursive: true })
  await mkdir(paths.job(projectId, id).directory, { recursive: true })
  await writeFile(paths.analysisFile(projectId, 'cut.mp4').file, '')
  const first = await prepareRenderPlan(paths, preview, 'preview', catalog, analyze)
  const second = await prepareRenderPlan(paths, { ...ctx, input: { plan: raw, outputName: '제목' } }, 'render', catalog, analyze)
  assert.notEqual(first.planId, second.planId)
  assert.deepEqual(await readPlan(paths, projectId, first.planId), { id: first.planId, plan: raw })
  assert.deepEqual(await readPlan(paths, projectId), { id: second.planId, plan: raw })
  const reused = await prepareRenderPlan(paths, { ...ctx, input: { planId: first.planId, plan: null, mode: 'video' } },
    'preview', catalog, analyze)
  assert.equal(reused.planId, first.planId)
  assert.deepEqual(JSON.parse(await readFile(paths.jobFile(projectId, id, 'plan.validated.json'), 'utf8')), reused.plan)
  assert.deepEqual(reused.plan.items, [])
  assert.equal(warnings.length, 3)
  await assert.rejects(prepareRenderPlan(paths, { ...ctx, input: { plan: raw, planId: first.planId, mode: 'video' } },
    'preview', catalog, analyze), { status: 400 })
})

test('움직이며 커지는 얼굴과 다른 장면을 피하고 항목과 자막 묶음마다 자리가 고정된다', async () => {
  const { frameHeads, faceUnion, resolveLayouts } = require('../src/main/engine/render/layout.ts')
  const { readFile } = require('node:fs/promises')
  const scenes = JSON.parse(await readFile(join(__dirname, '../../../packages/scenes/dist/catalog.json'), 'utf8')).scenes
    .filter(({ layout }) => layout)
  const track = { fps: 30, frames: Array.from({ length: 60 }, (_, index) => ({
    face: { cx: 0.5, cy: 0.42 - index * 0.004, w: 0.14 + index * 0.002, h: 0.15 + index * 0.0015, score: 1 },
  })) }
  const output = { width: 1080, height: 1920, fps: 30 }
  const faces = frameHeads(track, 30, 2, output, [])
  const transcript = { segments: [{ language: 'en', start: 0, end: 2, text: 'Try it now',
    words: ['Try', 'it', 'now'].map((text, i) => ({ text, start: i / 3, end: (i + 1) / 3 })) }] }
  const intersects = (box, face) => box.y < face.y + face.height - 1e-9 && box.y + box.height > face.y + 1e-9
  for (const scene of scenes) {
    const chosen = { sceneId: scene.id, layer: 'front', start: 0, end: 2, params: { ...scene.layout.when } }
    const plan = { items: [chosen] }
    const result = resolveLayouts(plan, { scenes }, transcript, faces, 30)
    assert.ok(result.layouts[0].length, scene.id)
    assert.deepEqual(resolveLayouts(plan, { scenes }, transcript, faces, 30), result)
    for (const span of result.layouts[0]) {
      assert.ok(Math.abs((span.box.x + span.box.width / 2) * 1080 - 540) <= 4, scene.id)
      assert.ok(span.box.x >= 0.12 && span.box.x + span.box.width <= 0.88 + 1e-9, scene.id)
      const union = faceUnion(faces, span, 30)
      assert.equal(intersects(span.box, union), false, scene.id)
      assert.ok(span.box.y >= 0.08 && span.box.y + span.box.height <= 0.8 + 1e-9)
    }
  }
  const caption = { sceneId: 'caption.basic', layer: 'front', start: 0, end: 2, params: { wordsPerChunk: 2 } }
  const title = { sceneId: 'title.pill', layer: 'front', start: 0, end: 2, params: {} }
  const { layouts } = resolveLayouts({ items: [title, caption] }, { scenes }, transcript, [], 30)
  assert.equal(layouts[1].length, 2)
  assert.ok(layouts[0][0].box.y + layouts[0][0].box.height <= layouts[1][0].box.y + 1e-9)
})

test('클로즈업이면 최소 배율과 경고를 적용하고 수동 위치는 지정한 띠에 유지한다', () => {
  const { resolveLayouts } = require('../src/main/engine/render/layout.ts')
  const scene = { id: 'title.hook', name: '훅 제목', layout: { preferredHeight: 350, minScale: 0.45 } }
  const item = { sceneId: scene.id, layer: 'front', start: 0, end: 1, params: {} }
  const faces = [{ x: 0, y: 0.09, width: 1, height: 0.68 }]
  const result = resolveLayouts({ items: [item] }, { scenes: [scene] }, undefined, faces, 1)
  assert.equal(result.layouts[0][0].box.scale, 0.45)
  assert.deepEqual(result.warnings, ['얼굴이 커서 훅 제목 장면이 얼굴과 겹칠 수 있어요'])
  const fixed = resolveLayouts({ items: [{ ...item, params: { position: 'top' } }] }, { scenes: [scene] }, undefined, faces, 1)
  assert.equal(fixed.layouts[0][0].box.y, 0.08)
  assert.equal(fixed.layouts[0][0].box.scale, 1)
  assert.equal(fixed.warnings.length, 1)
})

test('줄인 상자가 머리와 떨어지면 경고를 지우고 최소 배율에서도 겹치면 경고한다', () => {
  const { intersectBoxes, resolveLayouts } = require('../src/main/engine/render/layout.ts')
  const scene = overlay('title.hook', undefined, { layout: { preferredHeight: 350, minScale: 0.45 } })
  const plan = { items: [item(scene.id, { layer: 'front' })] }
  for (const [top, overlap] of [[0.19, false], [0.15, true]]) {
    const head = { x: 0.25, y: top, width: 0.5, height: 0.79 - top }
    const { layouts, frontIssues } = resolveLayouts(plan, { scenes: [scene] }, undefined, [head], 1)
    const { box } = layouts[0][0]
    assert.ok(box.scale < 1)
    assert.equal(intersectBoxes(box, head), overlap)
    assert.deepEqual(frontIssues, overlap ? [scene.id] : [])
  }
  // 머리가 화면 왼쪽과 오른쪽 밖에만 있으면 두 프레임을 감싼 사각형만 글자와 만난다.
  const outside = [-1, 1].map((x) => ({ x, y: 0, width: 0.1, height: 1 }))
  assert.deepEqual(resolveLayouts(plan, { scenes: [scene] }, undefined, outside, 1).frontIssues, [])
})

test('댓글 시트가 떠 있는 동안에도 대본에 있는 말은 앞 층 자막으로 나온다', async () => {
  const { resolveLayouts } = require('../src/main/engine/render/layout.ts')
  const catalog = JSON.parse(await readFile(join(__dirname, '../../../packages/scenes/dist/catalog.json'), 'utf8'))
  const plan = { items: [item('caption.basic', { end: 15, layer: 'front' }),
    item('cta.comment', { start: 11, end: 15, layer: 'behind', presetId: 'sheet' })] }
  const word = { text: '기다려요', start: 11.05, end: 12.29 }
  const transcript = { segments: [{ ...word, words: [word] }] }
  const { layouts } = resolveLayouts(plan, catalog, transcript, [], 30)
  assert.equal(layouts[0].length, 1)
  assert.equal(layouts[0][0].start, word.start)
  assert.ok(layouts[0][0].end >= word.end)
})

test('얼굴이 움직여도 두 자막 항목이 아래의 같은 자리를 쓰고 겹치는 장면 동안만 이동한다', () => {
  const { resolveLayouts, intersectBoxes } = require('../src/main/engine/render/layout.ts')
  const scene = overlay('caption.basic', undefined, { layout: {
    preferredHeight: 192, minScale: 0.55, bandOrder: ['bottom', 'top'],
  } })
  const words = [0, 1, 2].map((start) => ({ start, end: start + 0.4, text: '말해요.' }))
  const transcript = { segments: [{ start: 0, end: 3, words }] }
  const head = { x: 0.3, y: 0.28, width: 0.4, height: 0.35 }
  const faces = [head, { ...head, height: 0.44 }, head]
  const items = [item(scene.id, { layer: 'front', end: 2 }), item(scene.id, { layer: 'front', start: 2, end: 3 })]
  const run = (assigned) => resolveLayouts({ items }, { scenes: [scene] }, transcript, faces, 1, assigned)
  const { layouts } = run()
  const anchor = layouts[0][0].box
  assert.deepEqual(layouts[0][1].box, anchor)
  assert.deepEqual(layouts[1][0].box, anchor)
  assert.ok(anchor.scale < 1 && anchor.y > faces[1].y + faces[1].height)
  items.push(item('title.hook', { start: 1, end: 2 }))
  const occupied = { start: 1, end: 2, box: anchor }
  const detour = run([undefined, undefined, [occupied]]).layouts
  assert.deepEqual(detour[0][0].box, anchor)
  assert.equal(intersectBoxes(detour[0][1].box, anchor), false)
  assert.deepEqual(detour[1][0].box, anchor)
})

test('연속 알약 제목은 새 제목 시작에서 교대해 두 문구의 시간이 겹치지 않는다', () => {
  const catalog = { scenes: [overlay('title.pill')] }
  const raw = create([
    item('title.pill', { start: 0, end: 2, id: 'first' }),
    item('title.pill', { start: 1.5, end: 2.5, id: 'second' }),
    item('title.pill', { start: 2.5, end: 3, id: 'third' }),
  ])
  const { plan } = validatePlan(raw, catalog, analyze)
  assert.deepEqual(plan.items.map(({ start, end }) => [start, end]), [[0, 1.5], [1.5, 2.5], [2.5, 3]])
})

test('카메라 확대와 잘라내기를 반영한 머리 상자는 머리카락과 양쪽 8% 여유를 포함한다', () => {
  const { headOnOutput } = require('../src/main/engine/render/layout.ts')
  const box = headOnOutput({ cx: 0.55, cy: 0.65, w: 0.2, h: 0.1, score: 1 },
    { width: 100, height: 200 }, { x: 10, y: 20, w: 75, h: 150, angle: '0' })
  const expected = { x: (55 - 15.6 - 10) / 75, y: (130 - 23.6 - 20) / 150, width: 31.2 / 75, height: 35.2 / 150 }
  for (const key of Object.keys(expected)) assert.ok(Math.abs(box[key] - expected[key]) < 1e-9)
})

test('눈썹 위 머리카락에 닿는 퀴즈는 머리 상자 아래의 빈 띠에 놓는다', () => {
  const { frameHeads, intersectBoxes, resolveLayouts } = require('../src/main/engine/render/layout.ts')
  const scene = overlay('expr.quiz', undefined, { layout: { preferredHeight: 500, minScale: 0.45 } })
  const face = { cx: 0.5, cy: 0.46, w: 0.22, h: 0.18, score: 1 }
  const previous = { x: 0.12, y: 0.08, width: 0.76, height: 500 / 1920 }
  const heads = frameHeads({ fps: 1, frames: [{ face }] }, 1, 1, { width: 1080, height: 1920 }, [])
  const result = resolveLayouts({ items: [item(scene.id, { layer: 'front' })] }, { scenes: [scene] }, undefined, heads, 1)
  assert.ok(intersectBoxes(previous, heads[0]))
  assert.equal(intersectBoxes(result.layouts[0][0].box, heads[0]), false)
  assert.ok(result.layouts[0][0].box.y >= heads[0].y + heads[0].height - 1e-9)
})

test('자막은 아래에 공간이 있으면 아래를 쓰고 좁을 때만 위로 옮긴다', () => {
  const { resolveLayouts } = require('../src/main/engine/render/layout.ts')
  const scene = overlay('caption.basic', undefined, { layout: {
    preferredHeight: 192, minScale: 0.55, bandOrder: ['bottom', 'top'],
  } })
  const title = overlay('title.pill', undefined, { layout: { preferredHeight: 150, minScale: 0.55 } })
  const transcript = { segments: [{ start: 0, end: 1, words: [{ text: '한 문장', start: 0, end: 1 }] }] }
  const plan = { items: [item(scene.id, { layer: 'front' }), item(title.id, { layer: 'front' })] }
  const face = { x: 0.3, y: 0.35, width: 0.4, height: 0.2 }
  const result = resolveLayouts(plan, { scenes: [scene, title] }, transcript, [face], 1)
  assert.ok(Math.abs(result.layouts[0][0].box.y - 0.7) < 1e-9)
  assert.equal(result.layouts[1][0].box.y, 0.08)
  const close = resolveLayouts(plan, { scenes: [scene, title] }, transcript, [{ ...face, height: 0.4 }], 1)
  assert.equal(close.layouts[0][0].box.y, 0.08)
})

test('같은 띠에 배치된 두 상자는 1080 기준 24픽셀 이상 떨어진다', () => {
  const { occupiedBoxes, intersectBoxes, resolveLayouts } = require('../src/main/engine/render/layout.ts')
  const scene = overlay('title.pill', undefined, { layout: { preferredHeight: 150, minScale: 0.55 } })
  const a = item(scene.id, { id: 'first', layer: 'front', params: { position: 'top' } })
  const b = { ...a, id: 'second' }
  const { layouts } = resolveLayouts({ items: [a, b] }, { scenes: [scene] }, undefined, [], 30)
  const first = layouts[0][0].box, second = layouts[1][0].box
  assert.ok(Math.abs((second.y - first.y - first.height) * 1920 - 24) < 1e-7)
  const [occupied] = occupiedBoxes(layouts[0], a)
  const adjacent = { ...first, x: first.x + first.width + 23 / 1080 }
  assert.ok(intersectBoxes(adjacent, occupied))
  assert.equal(intersectBoxes({ ...adjacent, x: adjacent.x + 1 / 1080 }, occupied), false)
})

test('영상 끝 1프레임 이내는 양방향으로 경고 없이 맞추고 그 밖의 초과는 경고한다', () => {
  const catalog = { scenes: [overlay('fx.time')] }
  for (const fps of [30, 60]) {
    for (const delta of [-1 / fps, -0.0000625, 0, 1 / fps]) {
      const raw = create([item('fx.time', { start: 5, end: 10 + delta })])
      raw.output.fps = fps
      const { plan, warnings } = validatePlan(raw, catalog, analyze)
      assert.equal(plan.items[0].end, 10)
      assert.deepEqual(warnings, [])
    }
    const raw = create([item('fx.time', { start: 5, end: 10 + 1.1 / fps }),
      item('fx.time', { id: 'before', start: 5, end: 10 - 1.1 / fps })])
    raw.output.fps = fps
    const { plan, warnings } = validatePlan(raw, catalog, analyze)
    assert.deepEqual(plan.items.map(({ end }) => end), [10, 10 - 1.1 / fps])
    assert.equal(warnings.length, 1)
  }
})
