const assert = require('node:assert/strict')
const { execFileSync } = require('node:child_process')
const { mkdtemp, readFile, rm } = require('node:fs/promises')
const { tmpdir } = require('node:os')
const { join, resolve } = require('node:path')
const { test } = require('node:test')
const { validatePlan } = require('../src/main/engine/render/validate-plan.ts')
const { collectSoundCues } = require('../src/main/engine/render/sound-effects.ts')
const { buildGradeFilters, splitGrade } = require('../src/main/engine/render/grade.ts')
const { createNativeTools } = require('../src/main/engine/native-tools.ts')
const { nativePaths } = require('../src/main/engine/paths.ts')
const { writeCameraCommands } = require('../src/main/engine/render/camera.ts')

const root = resolve(__dirname, '../../..')
const scenes = join(root, 'packages/scenes/dist')
const read = async () => JSON.parse(await readFile(join(scenes, 'catalog.json'), 'utf8'))
const ids = 'R03 R05 R07 R09 R10 R14 R15 R16 R20 R24 R30 R32 R42 R45 R52 R55 R56 R57 R58 R59 R60 R61 R62 R105 R106 R107 R108'.split(' ')
const cues = {
  R03: [[0.1, 'double-tick', 0.5], [0.6, 'notification', 0.5]],
  R05: [[0, 'finger-snap', 0.8]],
  R07: [[0.1, 'impact', 0.6]],
  R52: [[0.1, 'impact', 0.6]],
  R55: [[0, 'whoosh-1', 0.8]],
  R56: [[0, 'slide', 0.9]],
  R57: [[0, 'snap', 0.8]],
  R60: [[0.2, 'sparkle', 0.6]],
  R62: [[0, 'stop', 0.8], [0.2, 'surprise', 0.5]],
  R105: [[0.1, 'sparkle', 0.6]],
  R108: [[0, 'impact', 0.8]],
}
const plan = (sceneId, params = {}, presetId, end = 1.5) => ({
  schemaVersion: 1, kind: 'reel', output: { width: 1080, height: 1920, fps: 30 }, seed: 42,
  source: { kind: 'analysis', path: 'sample.mp4', durationSec: 4 },
  items: [{ id: 'test', sceneId, start: 0, end, params, ...(presetId && { presetId }) }],
})
const analysis = { durationSec: 4, track: true, transcript: false, mask: true }

test('묶음 A의 27개 릴리컷 번호, 적용 옵션, 부속 장면과 효과음이 일치한다', async () => {
  const catalog = await read()
  for (const legacyId of ids) {
    const matches = catalog.scenes.filter((scene) =>
      scene.legacyId === legacyId || scene.presets?.some((preset) => preset.legacyId === legacyId))
    assert.equal(matches.length, 1, legacyId)
    const [scene] = matches
    const preset = scene.presets?.find((entry) => entry.legacyId === legacyId)
    const checked = validatePlan(plan(scene.id, {}, preset?.id), catalog, analysis).plan
    assert.equal(checked.items[0].sceneId, scene.id, legacyId)
    assert.deepEqual(validatePlan(checked, catalog, analysis).plan, checked, legacyId)
    assert.deepEqual(collectSoundCues(checked, catalog, 4).filter(({ sound }) => sound.startsWith('reelycut-')).map(({ time, sound, gain }) =>
      [time, sound.replace(/^reelycut-/u, ''), gain]), (cues[legacyId] ?? []).map(([time, sound, gain]) => [time, sound, gain * 0.55]), legacyId)
  }
  const spot = validatePlan(plan('fx.spotlight', { text: '영어 표현', color: '#123456' }, 'sparkle'), catalog, analysis).plan
  const word = spot.items.find((item) => item.params.part === 'word')
  assert.equal(word.behindMask, 'head')
  assert.equal(word.params.text, '영어 표현')
  assert.equal(word.params.color, '#123456')
  const { plan: withoutMask } = validatePlan(plan('fx.spotlight', {}, 'sparkle'), catalog, { ...analysis, mask: false })
  assert.ok(withoutMask.items.every(({ params }) => params.part !== 'word'), '머리 가림 자료가 없으면 글자를 앞에 그리지 않는다')
  assert.equal(spot.items.filter(({ layer }) => layer === 'front').length, 2)
  assert.throws(() => validatePlan(plan('camera.shake', {}, 'push', 2.5), catalog, analysis), /빠른 확대/u)
})

test('프로필 격자 가운데 칸에 원래 영상의 네 가장자리가 들어간다', async (t) => {
  const directory = await mkdtemp(join(tmpdir(), 'shortcut-profile-grid-'))
  t.after(() => rm(directory, { recursive: true, force: true }))
  const catalog = await read()
  for (const sceneId of ['camera.follow-face', 'camera.punch-in', 'camera.shake', 'camera.zoom-in']) {
    const atMinimum = validatePlan(plan(sceneId, { scale: 0.25 }), catalog, analysis).plan
    assert.equal(atMinimum.items[0].params.scale, 0.25, sceneId)
    const below = validatePlan(plan(sceneId, { scale: 0.249 }), catalog, analysis).plan
    assert.notEqual(below.items[0].params.scale, 0.249, sceneId)
  }
  const checked = validatePlan(plan('ui.profile-grid'), catalog, analysis).plan
  const grid = await writeCameraCommands(checked, catalog, scenes, undefined,
    checked.output, 1.5, join(directory, 'camera.cmd'), t.signal)
  const { w, h, x, y } = grid[15]
  assert.ok(Math.abs(1080 / w - 0.302) < 0.001, `가로 비율 ${1080 / w}`)
  assert.ok(Math.abs(1920 / h - 0.302) < 0.001, `세로 비율 ${1920 / h}`)
  assert.ok(Math.abs((540 - x) / w - 0.5) < 0.001, '가로 가운데')
  assert.ok(Math.abs((960 - y) / h - 0.5) < 0.001, '세로 가운데')
})

test('얼굴을 따라 움직이는 원형과 세로 띠 보정은 지정한 화소만 바꾼다', async (t) => {
  const dir = await mkdtemp(join(tmpdir(), 'shortcut-batch-a-'))
  t.after(() => rm(dir, { recursive: true, force: true }))
  const paths = nativePaths(dir, root)
  if ((await createNativeTools(paths).status()).ffmpeg !== 'ready') return t.skip('LGPL FFmpeg가 필요합니다.')
  const catalog = await read()
  const track = { fps: 30, frames: Array.from({ length: 60 }, (_, index) => ({
    t: index / 30, face: { cx: index < 6 ? 0.25 : 0.75, cy: index < 7 ? 0.32 : 0.71, w: 0.15, h: 0.13, score: 1 },
  })) }
  const ffmpeg = (input, filters) => execFileSync(paths.executable('ffmpeg'),
    ['-nostdin', '-v', 'error', '-filter_complex_threads', '2', '-f', 'lavfi', '-i', input,
      '-filter_complex', filters, '-map', '[video]', '-pix_fmt', 'rgb24', '-f', 'rawvideo', '-'], { cwd: dir })
  const render = async (sceneId, input, params) => {
    const stages = await buildGradeFilters(plan(sceneId, params), catalog, scenes, t.signal, dir, track, 64)
    const { branches, source } = splitGrade(stages, '[0:v]null', { width: 64, height: 96 })
    return ffmpeg(input, [...branches, source + '[video]'].join(';'))
  }
  const pixel = (frames, n, x, y) => frames.subarray((n * 64 * 96 + y * 64 + x) * 3, (n * 64 * 96 + y * 64 + x) * 3 + 3)
  const saturation = ([r, g, b]) => Math.max(r, g, b) - Math.min(r, g, b)
  const red = 'color=red:s=64x96:r=30:d=1.5'
  const frames = await render('grade.color-reveal', red, { speed: 1.2 })

  assert.ok(saturation(pixel(frames, 0, 16, 31)) > 150)
  assert.ok(saturation(pixel(frames, 0, 48, 68)) < 10)
  assert.ok(saturation(pixel(frames, 7, 48, 68)) > 150)
  assert.ok(saturation(pixel(frames, 7, 0, 0)) < 10)
  assert.ok(saturation(pixel(frames, 36, 0, 0)) > 150)
  assert.deepEqual(await render('grade.color-reveal', red, { speed: 1.2 }), frames)

  const checker = 'color=0x303030:s=64x96:r=30:d=1.5,drawgrid=w=4:h=4:t=1:c=white'
  const blurred = await render('grade.tilt-blur', checker, {})
  const contrast = (y) => pixel(blurred, 18, 12, y)[0] - pixel(blurred, 18, 14, y)[0]

  assert.ok(contrast(67) > 100, '얼굴 높이의 가는 선을 유지한다')
  assert.ok(contrast(23) < contrast(67) * 0.6, '얼굴 높이를 벗어난 가는 선은 흐려진다')
})
