const assert = require('node:assert/strict')
const { execFileSync } = require('node:child_process')
const { mkdtemp, readFile, rm, writeFile } = require('node:fs/promises')
const { tmpdir } = require('node:os')
const { join, resolve } = require('node:path')
const { test } = require('node:test')
const { validatePlan } = require('../src/main/engine/render/validate-plan.ts')
const { prepareStills, stillTimes } = require('../src/main/engine/render/stills.ts')
const { cameraCrop, cameraPadding, interpolateCamera, writeCameraCommands } = require('../src/main/engine/render/camera.ts')
const { collectSoundCues } = require('../src/main/engine/render/sound-effects.ts')
const { buildGradeFilters, splitGrade } = require('../src/main/engine/render/grade.ts')
const { compositeGraph } = require('../src/main/engine/render/composite.ts')
const { panelScene, prepareVideoPanels, writePanelCommands } = require('../src/main/engine/render/video-panels.ts')
const { createEyePicker } = require('../src/main/engine/render/eye-stills.ts')
const { createNativeTools } = require('../src/main/engine/native-tools.ts')
const { nativePaths } = require('../src/main/engine/paths.ts')

const output = { width: 64, height: 96, fps: 30 }
const frame = { t: 0, scale: 1, cx: 0.5, cy: 0.5, rotate: 0 }
const item = { id: 'a', sceneId: 'fx.test', start: 1, end: 2.5, params: { text: '시험 🔥 🐙' } }
const plan = { schemaVersion: 1, kind: 'reel', output: { width: 1080, height: 1920, fps: 30 }, seed: 0,
  source: { kind: 'analysis', path: 'sample.mp4', durationSec: 4 }, items: [item] }
const scene = { id: item.sceneId, kind: 'camera', layerHint: 'front', needs: ['stills'], uses: ['hook'],
  options: { type: 'object', properties: { text: { type: 'string' } } }, textSlots: ['text'] }
const analysis = { durationSec: 4, transcript: false, track: false }

test('빠른 확대, 장면 기준 정지 화면 요청, 이모지 목록을 검사한다', () => {
  const input = { ...plan, items: [{ ...item, speed: 'fast', stills: [{ at: 0.5 }] }] }
  assert.equal(validatePlan(input, { scenes: [scene] }, analysis).warnings.filter((warning) => warning.includes('이모지')).length, 1)
  for (const changes of [{ kind: 'overlay' }, { uses: ['any'] }]) {
    assert.throws(() => validatePlan(input, { scenes: [{ ...scene, ...changes }] }, analysis), /빠른 확대/u)
  }
  assert.throws(() => validatePlan({ ...input, items: [{ ...input.items[0], end: 3.1 }] }, { scenes: [scene] }, analysis), /빠른 확대/u)
  assert.throws(() => validatePlan(input, { scenes: [{ ...scene, needs: [] }] }, analysis), /정지 화면/u)
  assert.throws(() => validatePlan({ ...input, items: [{ ...input.items[0], stills: [{ at: 1.6 }] }] }, { scenes: [scene] }, analysis), /정지 화면/u)
  assert.deepEqual(stillTimes({ at: 0.5, count: 2, spread: 0.5 }, item, 4, 30), [1.5, 2])
  assert.deepEqual(stillTimes({ at: 'end' }, item, 4, 30), [2.5])
  assert.deepEqual(stillTimes({ count: 2 }, item, 4, 30), [0, 4 - 1 / 30])
})

test('카메라 축소와 바깥 이동은 자를 위치를 보존하고 흐림 세기를 보간한다', () => {
  const crop = cameraCrop({ ...frame, scale: 0.5, cx: -0.5, fill: 'none' }, output)
  assert.deepEqual(crop, { w: 128, h: 192, x: -96, y: -48, angle: '0.00000000', fill: 'none' })
  assert.deepEqual(cameraPadding([crop], output), { left: 96, right: 0, top: 48, bottom: 48 })
  assert.equal(interpolateCamera([{ ...frame, blurX: 0 }, { ...frame, t: 1, blurX: 1 }], 0.25).blurX, 0.25)
})

test('모든 카메라 키프레임에 최소 배율 0.25를 적용한다', async (t) => {
  const directory = await mkdtemp(join(tmpdir(), 'shortcut-camera-minimum-'))
  t.after(() => rm(directory, { recursive: true, force: true }))
  const catalog = { scenes: [0.25, 0.249].map((scale) => ({
    kind: 'camera', id: `camera.${scale}`, directory: '.', module: `camera-${scale}.mjs`,
  })) }
  for (const { id, module } of catalog.scenes) {
    const scale = Number(id.slice('camera.'.length))
    await writeFile(join(directory, module), `export const keyframes = () => [${JSON.stringify({ ...frame, scale })}]`)
  }
  const commands = (scale) => writeCameraCommands({ ...plan, items: [{ ...item, sceneId: `camera.${scale}`, start: 0, end: 1 }] },
    catalog, directory, undefined, output, 1, join(directory, 'camera.cmd'), t.signal)
  const [crop] = await commands(0.25)
  assert.deepEqual({ w: crop.w, h: crop.h, x: crop.x, y: crop.y }, { w: 256, h: 384, x: -96, y: -144 })
  await assert.rejects(commands(0.249), { code: 'scene_error' })
})

test('프리셋의 릴리컷 효과음과 기존 고정 신호를 함께 모은다', () => {
  const input = { ...plan, items: [{ ...item, presetId: 'fast' }] }
  const cues = collectSoundCues(input, { scenes: [{ ...scene,
    sfx: { reelycut: 'whip-pan', fixed: [{ at: 0.3, sound: 'click' }] },
    presets: [{ id: 'fast', legacyId: 'R05', options: {}, sfx: { reelycut: 'lean-in' } }] }] }, 4)
  assert.deepEqual(cues.map(({ time, sound }) => [time, sound]), [[1, 'reelycut-finger-snap'], [1.3, 'click']])
})

async function ffmpegFixture(t) {
  const root = resolve(__dirname, '../../..')
  const directory = await mkdtemp(join(tmpdir(), 'shortcut-effects-'))
  t.after(() => rm(directory, { force: true, recursive: true }))
  const paths = nativePaths(directory, root)
  const tools = createNativeTools(paths)
  if ((await tools.status()).ffmpeg !== 'ready') return t.skip('LGPL FFmpeg가 필요합니다.')
  const ffmpeg = (...args) => execFileSync(paths.executable('ffmpeg'), ['-y', '-v', 'error', '-filter_complex_threads', '2', ...args],
    { cwd: directory, maxBuffer: 20 * 1024 * 1024 })
  return { directory, ffmpeg, root, tools }
}

test('정지 화면은 같은 시각의 PNG를 재현하고 사용자가 고른 한글 사진 폴더를 먼저 쓴다', async (t) => {
  const f = await ffmpegFixture(t)
  if (!f) return
  const { directory, ffmpeg, root, tools } = f
  const file = join(directory, 'cut.mp4')
  const photos = join(root, 'packages/scenes')
  const catalog = { scenes: [scene] }
  const ctx = { jobDir: directory, signal: t.signal, trackChild: () => () => {}, log: { error() {}, info() {} } }
  ffmpeg('-f', 'lavfi', '-i', 'color=red:s=64x96:r=30:d=2',
    '-c:v', 'mpeg4', file)
  const base = { ...plan, output, items: [{ ...item, start: 0.5, end: 1.5, stills: [{ at: 'start' }] }] }
  const first = await prepareStills(base, catalog, photos, file, 2, undefined, tools, ctx)
  assert.deepEqual(first.a, ['/stills/still-0001.png'])
  const still = join(directory, first.a[0])
  const pixels = await readFile(still)
  assert.ok(pixels.length > 0)
  await prepareStills(base, catalog, photos, file, 2, undefined, tools, ctx)
  assert.deepEqual(await readFile(still), pixels)

  base.items[0].stills = [{ count: 2 }]
  const fallbacks = await prepareStills(base, catalog, photos, file, 2, undefined, tools, ctx)
  assert.deepEqual(fallbacks.a, ['/scenes/_media/photos/001.jpg', '/scenes/_media/photos/014.jpg'])
  const selected = await mkdtemp(join(directory, '고른 사진-'))
  const picture = await readFile(join(photos, '_media/photos/027.jpg'))
  await writeFile(join(selected, '한글.jpg'), picture)
  base.items[0].params = { images: selected }
  const custom = await prepareStills(base, catalog, photos, file, 2, undefined, tools, ctx)
  assert.deepEqual(custom.a, ['/stills/still-0001.png', '/stills/still-0001.png'])
  assert.notDeepEqual(await readFile(still), pixels)
})

test('LGPL 합성은 색 보정 값과 닦아내기 위치를 움직이고 원본과 섞는다', async (t) => {
  const f = await ffmpegFixture(t)
  if (!f) return
  const { directory, ffmpeg } = f
  const mod = 'grade.mjs'
  await writeFile(join(directory, mod), `export function filters() {
    return { filters: [{ name: 'hue', args: { s: 1 } }], fadeIn: 0.1, fadeOut: 0.1,
      region: { type: 'wipe', angle: 0, from: 0, to: 1 },
      keys: [{ t: 0, filter: 0, values: { s: 1 } }, { t: 0.5, filter: 0, values: { s: 0 } },
        { t: 0.5, filter: 'region', values: { progress: 0.75 } }] }
  }`)
  const gradePlan = { ...plan, output, items: [{ ...item, start: 0, end: 1 }] }
  const gradeFilters = await buildGradeFilters(gradePlan, { scenes: [{ ...scene, kind: 'grade',
    directory: '.', module: mod, filterNames: ['hue'] }] }, directory, t.signal, directory)
  const filter = compositeGraph({ setup: { plan: gradePlan }, crops: [], count: 30, fps: 30, gradeFilters }, false, false)
  const pixels = ffmpeg('-f', 'lavfi', '-i', 'color=red:s=64x96:r=30:d=1',
    '-f', 'lavfi', '-i', 'color=black@0:s=64x96:r=30:d=1,format=rgba',
    '-filter_complex', filter, '-map', '[video]', '-pix_fmt', 'rgb24', '-f', 'rawvideo', '-')
  const sample = (frame, x) => Array.from(pixels.subarray((frame * 64 * 96 + 48 * 64 + x) * 3,
    (frame * 64 * 96 + 48 * 64 + x) * 3 + 3))
  assert.ok(sample(0, 16)[0] - sample(0, 16)[1] > 200)
  assert.ok(Math.abs(sample(15, 16)[0] - sample(15, 16)[1]) < 10, sample(15, 16).join(','))
  assert.ok(sample(15, 55)[0] - sample(15, 55)[1] > 200)
  assert.ok(sample(29, 16)[0] > sample(15, 16)[0])
})

test('전후 슬라이더 경계와 필름 페이드가 화소별 계산과 일치한다', async (t) => {
  const f = await ffmpegFixture(t)
  if (!f) return
  await writeFile(join(f.directory, 'grade.mjs'), `export function filters(params) {
    return { filters: [{ name: 'lutrgb', args: { r: 0, g: 0, b: 0 } }], ...params }
  }`)
  const catalog = { scenes: [{ ...scene, kind: 'grade', directory: '.', module: 'grade.mjs', filterNames: ['lutrgb'] }] }
  for (const params of [
    { region: { type: 'wipe', angle: 159, from: 0.13, to: 0.88 } },
    { region: { type: 'wipe', angle: 0, from: 0.5, to: 0.5, outside: true } },
    { fadeIn: 0.3, fadeOut: 0.3 },
  ]) {
    const gradePlan = { ...plan, output, items: [{ ...item, start: 0.1, end: 0.9, params }] }
    const [stage] = await buildGradeFilters(gradePlan, catalog, f.directory, t.signal, f.directory)
    const render = (grade, format) => {
      const { branches, source } = splitGrade([grade], `[0:v]format=${format}`, output)
      return f.ffmpeg('-f', 'lavfi', '-i', 'color=0xec8451:s=64x96:r=30:d=1',
        '-filter_complex', [...branches, source + '[video]'].join(';'), '-map', '[video]', '-pix_fmt', 'rgb24', '-f', 'rawvideo', '-')
    }
    for (const format of ['gbrp', 'yuv420p']) {
      const expected = render({ filters: stage.filters, enable: stage.enable, mix: stage.mix }, format)
      const actual = render(stage, format)
      assert.equal(actual.length, expected.length)
      for (let index = 0; index < actual.length; index++) {
        if (Math.abs(actual[index] - expected[index]) <= 1) continue
        // 4:2:0 shares a chroma sample across four pixels at the diagonal edge.
        const x = Math.floor(index / 3) % output.width
        const nearEdge = params.region && [-2, -1, 1, 2].some(dx => x + dx >= 0 && x + dx < output.width &&
          Math.abs(expected[index + dx * 3] - expected[index]) > 1)
        assert.ok(nearEdge, JSON.stringify({ params, format, index, actual: actual[index], expected: expected[index] }))
      }
    }
  }
})

test('LGPL 합성은 축소 채움과 같은 위치로 마스크를 옮겨 머리 부분만 가린다', async (t) => {
  const f = await ffmpegFixture(t)
  if (!f) return
  const { directory, ffmpeg } = f
  const mod = 'camera.mjs'
  await writeFile(join(directory, mod), `export function keyframes() {
    return [{ t: 0, scale: 0.5, cx: 0.5, cy: 0.5, rotate: 0, fill: 'color:#0000ff' }]
  }`)
  const cameraPlan = { ...plan, output, items: [{ ...item, start: 0, end: 1 }] }
  const crops = await writeCameraCommands(cameraPlan, { scenes: [{ ...scene, directory: '.', module: mod }] },
    directory, undefined, output, 1, join(directory, 'camera.cmd'), t.signal)
  await writeFile(join(directory, 'head-mask.cmd'),
    '0 drawbox@head x 20,drawbox@head y 25,drawbox@head w 24,drawbox@head h 23;\n')
  const filter = compositeGraph({ setup: { plan: cameraPlan }, crops, count: 1, fps: 30 }, true, true)
  const pixels = ffmpeg('-f', 'lavfi', '-i', 'color=red:s=64x96:r=30:d=1',
    '-f', 'lavfi', '-i', 'color=black@0:s=64x288:r=30:d=1,format=rgba,drawbox=x=28:y=192:w=8:h=96:color=green:t=fill:replace=1',
    '-f', 'lavfi', '-i', 'color=white:s=64x96:r=30:d=1,format=gray',
    '-filter_complex', filter, '-map', '[video]', '-pix_fmt', 'rgb24', '-f', 'rawvideo', '-')
  const dominant = (x, y) => Array.from(pixels.subarray((y * 64 + x) * 3, (y * 64 + x) * 3 + 3))
    .reduce((best, value, index, colors) => value > colors[best] ? index : best, 0)
  assert.equal(dominant(4, 4), 2, '바깥은 파란색')
  assert.equal(dominant(32, 36), 0, '머리 상자 안에서만 원본 빨강이 보인다')
  assert.equal(dominant(32, 60), 1, '사람의 어깨 위에 초록 효과가 보인다')
})

test('세 칸 비교는 지정한 프레임에서만 세 가지 색으로 쌓고 뒤 층을 끈다', async (t) => {
  const f = await ffmpegFixture(t)
  if (!f) return
  const { directory, ffmpeg, root } = f
  const sceneDirectory = join(root, 'packages/scenes/dist')
  const catalog = JSON.parse(await readFile(join(sceneDirectory, 'catalog.json'), 'utf8'))
  const compared = { ...plan, output, items: [{ ...item, sceneId: panelScene, start: 1 / 30, end: 2 / 30 }] }
  const panels = await prepareVideoPanels(compared, catalog, sceneDirectory, t.signal)
  await writePanelCommands(compared, undefined, [], output, directory, t.signal)
  const graph = compositeGraph({ setup: { plan: compared }, panels, crops: [], count: 3, fps: 30, start: 0 }, true, false)
  const pixels = ffmpeg('-f', 'lavfi', '-i', 'color=teal:s=64x96:r=30:d=1',
    '-f', 'lavfi', '-i', 'color=black@0:s=64x192:r=30:d=1,format=rgba,drawbox=x=0:y=96:w=64:h=96:color=red:t=fill:replace=1',
    '-f', 'lavfi', '-i', 'color=black:s=64x96:r=30:d=1,format=gray',
    '-filter_complex', graph, '-map', '[video]', '-pix_fmt', 'rgb24', '-f', 'rawvideo', '-')
  assert.equal(pixels.length, 3 * 64 * 96 * 3)
  const at = (frame, y) => [...pixels.subarray((frame * 96 + y) * 64 * 3, (frame * 96 + y) * 64 * 3 + 3)]
  assert.ok(at(0, 15)[0] > 230 && at(2, 15)[0] > 230)
  const rows = [15, 45, 75].map((y) => at(1, y))
  assert.ok(rows.every(([red]) => red < 130))
  assert.equal(new Set(rows.map(String)).size, 3)
})

test('얼굴 조각은 눈을 더 뜬 프레임을 고르고 모델이 없으면 기존 시각을 유지한다', async (t) => {
  const f = await ffmpegFixture(t)
  if (!f) return
  const { directory, ffmpeg, tools } = f
  const source = join(directory, 'source.mp4')
  ffmpeg('-f', 'lavfi', '-i', 'color=teal:s=64x96:r=30:d=1', '-c:v', 'mpeg4', source)
  const face = { cx: 0.5, cy: 0.4, w: 0.2, h: 0.15, score: 1 }
  const track = { fps: 30, frames: Array.from({ length: 30 }, (_, frame) => ({ t: frame / 30, face })) }
  const ctx = { cwd: directory, signal: t.signal, trackChild: () => () => {}, log: { error() {}, info() {} } }
  let scored = 0
  const eyes = createEyePicker(async () => ({
    scoreEyes({ size, frames }) {
      scored++
      assert.equal(frames.length, 5)
      assert.ok(frames.every(({ byteLength }) => byteLength === size * size * 3))
      return [0.1, 0.9, 0.2, 0.9, 0.3]
    }, close() {},
  }), tools, source, track, 30, 1, ctx)
  assert.equal(await eyes.pick(0.5), 10 / 30)
  assert.equal(await eyes.pick(0.5), 10 / 30)
  assert.equal(scored, 1)
  eyes.close()
  const fallback = createEyePicker(async () => undefined, tools, source, track, 30, 1, ctx)
  assert.equal(await fallback.pick(0.5), 0.5)
})
