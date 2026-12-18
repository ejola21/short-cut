const assert = require('node:assert/strict')
const { execFileSync } = require('node:child_process')
const { createHash } = require('node:crypto')
const { mkdtemp, mkdir, readFile, writeFile, rm } = require('node:fs/promises')
const { tmpdir } = require('node:os')
const { dirname, join, resolve } = require('node:path')
const { setTimeout: delay } = require('node:timers/promises')
const { test } = require('node:test')
const { startEngine } = require('../src/main/engine/service.ts')
const { headOnOutput, intersectBoxes } = require('../src/main/engine/render/layout.ts')
const { createNativeTools } = require('../src/main/engine/native-tools.ts')
const { enginePaths, nativePaths } = require('../src/main/engine/paths.ts')

async function fixture(t, onLayerFrame, settings) {
  const root = resolve(__dirname, '../../..')
  const directory = await mkdtemp(join(tmpdir(), 'shortcut-render-'))
  const tools = createNativeTools(nativePaths(directory, root))
  if ((await tools.status()).ffmpeg !== 'ready' || process.platform !== 'darwin') {
    t.skip('macOS용 LGPL FFmpeg와 VideoToolbox가 있어야 영상 검사를 실행합니다.')
    await rm(directory, { recursive: true, force: true })
    return
  }
  const outputDir = join(directory, 'results')
  const log = { error: () => {}, info: () => {} }
  const nativeCtx = { cwd: directory, signal: t.signal, trackChild: () => () => {}, log }
  let engine
  t.after(async () => {
    await engine?.stop()
    await rm(directory, { recursive: true, force: true })
  })
  const catalog = JSON.parse(await readFile(join(root, 'packages/scenes/dist/catalog.json'), 'utf8'))
  engine = await startEngine({ dataDirectory: directory, engineVersion: 'test', resourcesDirectory: root, settings,
    rendering: { catalog, outputDir, onLayerFrame, sceneDirectory: join(root, 'packages/scenes/dist'), soundDirectory: join(root, 'packages/sounds'), worker: { executable: require('electron'), appPath: join(__dirname, '..') } } })
  const info = JSON.parse(await readFile(join(directory, 'engine.json'), 'utf8'))
  async function call(path, body) {
    const response = await fetch(`http://127.0.0.1:${info.port}/v1/${path}`, {
      method: body ? 'POST' : 'GET', headers: { authorization: `Bearer ${info.token}`, 'content-type': 'application/json' },
      body: body && JSON.stringify(body),
    })
    return { status: response.status, data: await response.json() }
  }
  const project = (await call('projects', { kind: 'reel' })).data
  const analysis = join(directory, 'projects', project.id, 'analysis')
  await mkdir(analysis)
  const source = join(analysis, 'cut.mp4')
  const mask = join(analysis, 'mask.mkv')
  const plan = { schemaVersion: 1, kind: 'reel', seed: 1, output: { width: 1080, height: 1920 },
    source: { kind: 'analysis', path: '', durationSec: 2 }, items: [] }
  async function job(type, input) {
    const result = await call('jobs', { type, input, projectId: project.id })
    assert.equal(result.status, 202, JSON.stringify(result.data))
    const id = result.data.id
    for (let i = 0; i < 3000; i++) {
      const current = (await call(`jobs/${id}`)).data
      if (current.status !== 'working') {
        assert.equal(current.status, 'completed', JSON.stringify(current))
        return current
      }
      await delay(20)
    }
    assert.fail('렌더 작업 제한 시간을 넘었습니다.')
  }
  return { directory, tools, nativeCtx, outputDir, call, project, source, mask, plan, job }
}

test('세 칸 비교의 글자와 유리 위젯은 각 머리 상자를 피해 고정된다', { timeout: 90_000 }, async (t) => {
  const frames = new Map()
  const f = await fixture(t, (_job, time, layer, rgba) => { if (layer === 'front') frames.set(time, rgba) })
  if (!f) return
  const { tools, source, nativeCtx, job, plan } = f
  const width = 270, height = 480, band = height / 3
  await tools.ffmpeg(['-y', '-v', 'error', '-f', 'lavfi', '-i', 'color=black:s=270x480:r=30:d=2',
    '-c:v', 'mpeg4', source], nativeCtx)
  const writeFaces = (faces) => writeFile(join(dirname(source), 'track.json'), JSON.stringify({
    schemaVersion: 1, fps: 30, analysisWidth: width,
    frames: Array.from({ length: 60 }, (_, i) => ({ t: i / 30, face: faces[i < 30 ? 0 : 1] })),
  }))
  const output = { width, height }
  const times = [0.7, 1.4]
  const preview = async (sceneId) => {
    frames.clear()
    await job('preview', { mode: 'stills', width, times, plan: { ...plan, sfx: false,
      items: [{ sceneId, id: 'effect', start: 0, end: 2, params: {} }] } })
    assert.equal(frames.size, 2)
  }
  const inkBox = (rgba, from, to) => {
    let left = width, right = -1, top = height, bottom = -1
    for (let y = from; y < to; y++) for (let x = 0; x < width; x++) {
      if (rgba[(y * width + x) * 4 + 3] < 128) continue
      left = Math.min(left, x); right = Math.max(right, x)
      top = Math.min(top, y); bottom = Math.max(bottom, y)
    }
    assert.ok(left < right && top < bottom, '글자가 보여야 한다')
    return { x: left / width, y: top / height, width: (right + 1 - left) / width, height: (bottom + 1 - top) / height }
  }
  const compare = [{ cx: 0.55, cy: 0.42, w: 0.22, h: 0.23, score: 1 },
    { cx: 0.61, cy: 0.44, w: 0.22, h: 0.23, score: 1 }]
  await writeFaces(compare)
  await preview('full.compare-panels')
  for (let row = 0; row < 3; row++) {
    for (const rgba of frames.values()) {
      const text = inkBox(rgba, row * band + 2, (row + 1) * band - 2)
      for (const face of compare) {
        const head = headOnOutput(face, output)
        const crop = Math.floor(face.cy * height - band / 2)
        const headTop = Math.max(0, head.y * height - crop)
        const headBottom = Math.min(band, (head.y + head.height) * height - crop)
        const rowHead = { ...head, y: (row * band + headTop) / height, height: (headBottom - headTop) / height }
        assert.equal(intersectBoxes(text, rowHead), false, `${row + 1}번째 칸 글자와 머리`)
      }
    }
  }
  const widgets = [{ cx: 0.60, cy: 0.54, w: 0.28, h: 0.20, score: 1 },
    { cx: 0.64, cy: 0.57, w: 0.28, h: 0.20, score: 1 }]
  await writeFaces(widgets)
  await preview('ui.glass-widgets')
  for (const rgba of frames.values()) {
    inkBox(rgba, 0, height)
    let qualityRing = 0
    for (let i = 0; i < rgba.length; i += 4) {
      const [red, green, blue, alpha] = rgba.subarray(i, i + 4)
      if (alpha >= 128 && green > red + 24 && green > blue + 20) qualityRing++
    }
    assert.ok(qualityRing > 5, '4K 화질 카드의 고리가 보여야 한다')
    for (const face of widgets) {
      const head = headOnOutput(face, output)
      let overlap = 0
      for (let y = Math.ceil(head.y * height); y < (head.y + head.height) * height; y++) {
        for (let x = Math.ceil(head.x * width); x < (head.x + head.width) * width; x++) {
          if (rgba[(y * width + x) * 4 + 3] >= 32) overlap++
        }
      }
      assert.equal(overlap, 0, '유리 위젯과 머리가 겹친 픽셀')
    }
  }
})

test('머리 뒤 글자와 자막·제목을 한 화면에서 각각 읽을 수 있다', { timeout: 90_000 }, async (t) => {
  const layers = new Map()
  const f = await fixture(t, (_job, time, layer, pixels) => layers.set(layer, { time, pixels }))
  if (!f) return
  const { plan, source, mask, nativeCtx, tools, job } = f
  await tools.ffmpeg(['-y', '-v', 'error', '-f', 'lavfi', '-i', 'color=black:s=270x480:r=30:d=2',
    '-c:v', 'mpeg4', source], nativeCtx)
  await tools.ffmpeg(['-y', '-v', 'error', '-f', 'lavfi', '-i',
    'color=black:s=270x480:r=30:d=2,drawbox=x=105:y=159:w=58:h=113:color=white:t=fill',
    '-c:v', 'ffv1', '-pix_fmt', 'gray', mask], nativeCtx)
  const face = { cx: 0.5, cy: 0.45, w: 0.21, h: 0.16, score: 1 }
  await writeFile(join(dirname(source), 'track.json'), JSON.stringify({ schemaVersion: 1, fps: 30, analysisWidth: 270,
    frames: Array.from({ length: 60 }, (_, i) => ({ t: i / 30, face })) }))
  const words = [{ text: '표현을', start: 0.32, end: 0.63, p: 1 }, { text: '연습해요', start: 0.66, end: 1.15, p: 1 }]
  await writeFile(join(dirname(source), 'transcript.json'), JSON.stringify({ schemaVersion: 1, model: 'medium',
    language: 'ko', durationSec: 2, segments: [{ id: 'segment', language: 'ko', start: 0.32, end: 1.15,
      text: '표현을 연습해요', words }] }))
  const clip = { start: 0, end: 2 }
  const items = [
    { ...clip, id: 'back', layer: 'behind', sceneId: 'title.behind', presetId: 'drop', params: {} },
    { ...clip, id: 'caption', layer: 'front', sceneId: 'caption.pop', presetId: 'timed', params: { emphasis: ['표현을'] } },
    { ...clip, id: 'front', layer: 'front', sceneId: 'title.pill', params: { text: '오늘의 영어' } },
  ]
  const time = 0.7, width = 270, height = 480
  const result = await job('preview', { width, times: [time], mode: 'stills', plan: { ...plan, sfx: false, items } })
  const auditFile = resolve(result.artifacts[0].path, '../../../layout.json')
  const { layouts, behind } = JSON.parse(await readFile(auditFile, 'utf8'))
  const boxes = layouts.map((spans) => spans.find(({ start, end }) => start <= time && time < end).box)
  assert.equal(behind[0].position, 'top')
  assert.ok(behind[0].ratio >= 0.7)
  assert.ok(boxes[0].scale < 1)
  assert.ok(boxes[0].y + boxes[0].height <= face.cy - face.h * 1.18 + 1e-9)
  for (const [i, box] of boxes.entries()) {
    for (const other of boxes.slice(i + 1)) assert.equal(intersectBoxes(box, other), false)
    const { pixels } = layers.get(i === 0 ? 'head' : 'front')
    let ink = 0
    for (let y = Math.ceil(box.y * height); y < (box.y + box.height) * height; y++) {
      for (let x = Math.ceil(box.x * width); x < (box.x + box.width) * width; x++) {
        if (pixels[(y * width + x) * 4 + 3] > 127) ink++
      }
    }
    assert.ok(ink > 20, items[i].id)
  }
})

test('합성 렌더에서 사람 뒤 제목만 마스크에 가리고 AAC와 출력 형식을 보존한다', { timeout: 80_000 }, async (t) => {
  const f = await fixture(t)
  if (!f) return
  const { directory, outputDir, tools, nativeCtx, source, mask, plan, call, project, job } = f
  assert.equal((await call('jobs', { projectId: project.id, type: 'render', input: { plan, outputName: '시험' } })).status, 400)
  await tools.ffmpeg(['-y', '-v', 'error', '-f', 'lavfi', '-i', 'color=black:s=320x568:r=60:d=2',
    '-f', 'lavfi', '-i', 'sine=f=420:d=2:r=48000', '-c:v', 'h264_videotoolbox', '-c:a', 'aac', '-b:a', '192k', source], nativeCtx)
  await tools.ffmpeg(['-y', '-v', 'error', '-f', 'lavfi', '-i', 'color=black:s=54x96:r=60:d=2,drawbox=x=0:y=0:w=27:h=96:color=white:t=fill',
    '-c:v', 'ffv1', '-pix_fmt', 'gray', mask], nativeCtx)
  assert.equal((await call('jobs', { projectId: project.id, type: 'render', input: {
    plan: { ...plan, output: { width: 720, height: 1280 } }, outputName: '시험',
  } })).status, 400)
  await mkdir(outputDir)
  await writeFile(join(outputDir, '시험.mp4'), '기존 파일')
  const items = [
    { id: 'behind', layer: 'behind', sceneId: 'fx.title-basic', start: 0, end: 1, params: { text: '아주 긴 제목 시험 장면' } },
    { id: 'front', layer: 'front', sceneId: 'fx.title-basic', start: 1, end: 2, params: { text: '아주 긴 제목 시험 장면' } },
  ]
  const result = await job('render', { plan: { ...plan, items, sfx: false }, outputName: '시험' })
  const byName = Object.fromEntries(result.artifacts.map(({ path, label }) => [label, path]))
  const final = byName['완성 영상']
  assert.ok((await readFile(byName['표지'])).length > 0)
  assert.equal(await readFile(join(outputDir, '시험.mp4'), 'utf8'), '기존 파일')
  assert.deepEqual(await readFile(join(outputDir, '시험 (2).mp4')), await readFile(final))
  const { stdout } = await tools.ffprobe(['-v', 'error', '-show_streams', '-of', 'json', final], nativeCtx)
  const [video, audio] = JSON.parse(stdout).streams
  assert.deepEqual([video.width, video.height, video.avg_frame_rate, video.codec_name, video.pix_fmt],
    [1080, 1920, '30/1', 'h264', 'yuv420p'])
  assert.equal(audio.codec_name, 'aac')
  const audioHash = (p) => tools.ffmpeg(['-v', 'error', '-i', p, '-map', '0:a:0', '-c', 'copy', '-f', 'hash', '-'], nativeCtx)
  assert.equal((await audioHash(source)).stdout, (await audioHash(final)).stdout)

  async function brightAt(time) {
    const raw = join(directory, 'decoded.gray')
    await tools.ffmpeg(['-y', '-v', 'error', '-ss', time, '-i', final, '-frames:v', '1', '-pix_fmt', 'gray', '-f', 'rawvideo', raw], nativeCtx)
    const pixels = await readFile(raw)
    const counts = [0, 0]
    for (let y = 0; y < 1920; y++) {
      for (let x = 0; x < 1080; x++) {
        if (Math.abs(x - 540) > 24 && pixels[y * 1080 + x] > 180) counts[Number(x >= 540)]++
      }
    }
    return counts
  }
  const audit = JSON.parse(await readFile(join(dirname(dirname(final)), 'layout.json'), 'utf8'))
  assert.ok(audit.behind[0].ratio >= 0.7)
  const behind = await brightAt('0.75')
  const front = await brightAt('1.75')
  assert.equal(behind[0], 0)
  assert.ok(behind[1] > 500)
  assert.ok(front[0] > 500 && front[1] > 500)
  t.diagnostic(JSON.stringify({ behind, front, timings: result.timings }))
})

test('영상 없이 고른 세 장면을 1080×1920 30 fps로 만들고 같은 시각의 픽셀이 일치한다', { timeout: 120_000 }, async (t) => {
  const f = await fixture(t, undefined, () => ({ status: 200, body: { look: 'fast-open', accent: '#F6C177' } }))
  if (!f) return
  const { directory, tools, nativeCtx, call, project, job } = f
  const endpoint = `projects/${project.id}/graphic-plan`
  const scenes = [{ id: 'M3', texts: { h: '합성 영상의 조회수' } }, { id: 'm31' }, { id: 'M32' }]
  assert.equal((await call(endpoint, { scenes: [{ id: 'M03' }] })).status, 400)
  assert.equal((await call(endpoint, { scenes: [{ id: 'M103' }, { id: 'M31' }] })).status, 400)
  assert.equal((await call(endpoint, { scenes: [{ id: 'M03', texts: { wrong: '없는 칸' } }, { id: 'M31' }] })).status, 400)
  const saved = await call(endpoint, { scenes, sfx: false })
  assert.equal(saved.status, 201, JSON.stringify(saved.data))
  const { planId, plan } = saved.data
  assert.equal(plan.source.kind, 'graphic')
  assert.deepEqual(plan.theme, { preset: 'fast-open', overrides: { accent: '#F6C177' } })
  assert.deepEqual(plan.items.map(({ sceneId }) => sceneId), ['motion.m03', 'motion.m31', 'motion.m32'])
  assert.equal(plan.items[0].params.h, '합성 영상의 조회수')
  assert.equal(plan.items[1].start, plan.items[0].end)
  assert.equal(plan.items[2].end, plan.source.durationSec)
  const times = plan.items.map(({ start, end }) => (start + end) / 2)
  const first = await job('preview', { planId, mode: 'stills', times })
  const second = await job('preview', { planId, mode: 'stills', times })
  async function frameHashes(group) {
    return Promise.all(group.artifacts.filter(({ path }) => path.endsWith('.png')).map(async ({ path }) =>
      createHash('sha256').update(await readFile(path)).digest('hex')))
  }
  const hashes = await frameHashes(first)
  assert.equal(new Set(hashes).size, 3)
  assert.deepEqual(hashes, await frameHashes(second))
  const result = await job('render', { plan: { ...plan, sfx: true }, outputName: '영상 없이 만들기 시험' })
  const final = result.artifacts.find(({ kind }) => kind === 'video').path
  assert.ok(final.startsWith(directory))
  const { stdout } = await tools.ffprobe(['-v', 'error', '-show_streams', '-of', 'json', final], nativeCtx)
  const [video, audio] = JSON.parse(stdout).streams
  assert.deepEqual([video.width, video.height, video.avg_frame_rate, video.codec_name], [1080, 1920, '30/1', 'h264'])
  assert.equal(Number(video.nb_frames), Math.round(plan.source.durationSec * 30))
  assert.equal(audio.codec_name, 'aac')
  assert.ok((await readFile(resolve(dirname(final), '../sfx-reelycut-whoosh-1.wav'))).length > 44)
  assert.ok((await readFile(resolve(dirname(final), '../sfx-reelycut-slide.wav'))).length > 44)
})

test('카메라 확대를 적용한 격자의 간격은 계획 배율과 1% 이내에서 일치한다', { timeout: 80_000 }, async (t) => {
  const f = await fixture(t)
  if (!f) return
  const { directory, tools, nativeCtx, source, plan, job } = f
  await tools.ffmpeg(['-y', '-v', 'error', '-f', 'lavfi', '-i', 'color=black:s=1080x1920:r=30:d=3,drawgrid=w=60:h=60:t=3:c=white',
    '-c:v', 'h264_videotoolbox', source], nativeCtx)
  const result = await job('render', {
    plan: { ...plan, items: [{ id: 'zoom', sceneId: 'camera.zoom-in', start: 0, end: 2, params: { scale: 2 } }] },
    outputName: '격자',
  })
  const final = result.artifacts.find(({ kind }) => kind === 'video').path
  async function period(at) {
    const file = join(directory, 'grid.gray')
    await tools.ffmpeg(['-y', '-v', 'error', '-ss', at, '-i', final, '-frames:v', '1', '-pix_fmt', 'gray', '-f', 'rawvideo', file], nativeCtx)
    const image = await readFile(file)
    const lines = []
    let brightBefore = false
    for (let x = 0; x < 1080; x++) {
      let brightCount = 0
      for (let y = 0; y < 180; y++) brightCount += Number(image[y * 1080 + x] > 160)
      const bright = brightCount > 100
      if (bright && !brightBefore) lines.push(x)
      brightBefore = bright
    }
    const gaps = lines.slice(1).map((x, i) => x - lines[i]).sort((a, b) => a - b)
    return gaps[Math.floor(gaps.length / 2)]
  }
  const measurements = []
  for (const [at, expected] of [['0.0', 60], ['1.0', 66], ['1.5', 63], ['2.4', 60]]) {
    const measured = await period(at)
    assert.ok(Math.abs(measured / expected - 1) <= 0.01, `${at}s: ${measured}px, 기대값 ${expected}px`)
    measurements.push({ at, measured, expected })
  }
  t.diagnostic(JSON.stringify(measurements))
})

test('같은 크기와 시각의 미리보기 PNG와 렌더 프레임은 장면 픽셀 해시가 같다', { timeout: 90_000 }, async (t) => {
  const hashes = {}
  const previewOrder = []
  const f = await fixture(t, (job, time, layer, pixels) => {
    if (job.type === 'preview' && job.input.mode === 'stills' && layer === 'front') previewOrder.push(time)
    if (time === 0.8 && layer === 'front') hashes[job.type] = createHash('sha256').update(pixels).digest('hex')
  })
  if (!f) return
  const { directory, tools, nativeCtx, source, plan, project, call, job } = f
  await tools.ffmpeg(['-y', '-v', 'error', '-f', 'lavfi', '-i', 'testsrc2=s=320x568:r=60:d=2',
    '-c:v', 'h264_videotoolbox', source], nativeCtx)
  const content = { ...plan, items: [{ id: 'title', sceneId: 'fx.title-basic', layer: 'behind',
    start: 0, end: 2, params: { text: '같은 장면' } }] }
  for (const times of [[2], Array(13).fill(0.8)]) {
    const invalid = await call('jobs', { projectId: project.id, type: 'preview', input: { plan: content, mode: 'stills', times } })
    assert.equal(invalid.status, 400, JSON.stringify(invalid.data))
  }
  const rendered = await job('render', { plan: content, outputName: '비교 영상' })
  assert.ok(rendered.warnings.includes('사람 뒤 효과를 쓰려면 분석의 추적 단계가 필요해요'))
  const still = await job('preview', { plan: content, mode: 'stills', times: [1.5, 0.8, 0.3, 1.2], width: 1080 })
  assert.deepEqual(still.artifacts.map(({ label }) => label), ['미리보기 1', '미리보기 2', '미리보기 3', '미리보기 4', '한눈에보기'])
  assert.deepEqual(previewOrder.splice(0), [0.3, 0.8, 1.2, 1.5])
  assert.deepEqual(still.artifacts.map(({ timeSec }) => timeSec), [0.3, 0.8, 1.2, 1.5, undefined])
  const stillPng = await readFile(still.artifacts[0].path)
  assert.equal(stillPng.toString('ascii', 1, 4), 'PNG')
  assert.equal(stillPng.readUInt32BE(16), 1080)
  assert.equal(stillPng.readUInt32BE(20), 1920)
  const sheet = still.artifacts.at(-1).path
  const contact = await readFile(sheet)
  assert.equal(contact.readUInt16BE(0), 0xffd8)
  const emptyTile = join(directory, 'empty-tile.rgb')
  await tools.ffmpeg(['-y', '-v', 'error', '-i', sheet, '-vf', 'crop=2:2:405:720', '-frames:v', '1',
    '-pix_fmt', 'rgb24', '-f', 'rawvideo', emptyTile], nativeCtx)
  const rgb = await readFile(emptyTile)
  assert.equal(rgb.length, 12)
  assert.ok([...rgb].every((channel) => Math.abs(channel - 240) <= 2), `빈 칸 픽셀: ${[...rgb]}`)
  assert.ok(hashes.render)
  assert.equal(hashes.preview, hashes.render)
  t.diagnostic(`t=0.8s 장면 SHA-256 ${hashes.preview}`)

  const video = await job('preview', { plan: content, mode: 'video' })
  const { stdout } = await tools.ffprobe(['-v', 'error', '-select_streams', 'v:0',
    '-show_entries', 'stream=width,height,avg_frame_rate', '-of', 'json', video.artifacts[0].path], nativeCtx)
  assert.deepEqual(JSON.parse(stdout).streams[0], { width: 540, height: 960, avg_frame_rate: '15/1' })

  const inferred = await job('preview', { plan: { ...plan, items: [
    { ...content.items[0], id: 'late', start: 1, end: 2 },
    { ...content.items[0], id: 'early', start: 0, end: 1 },
  ] }, mode: 'stills' })
  assert.deepEqual(previewOrder.splice(0), [0.5, 1.5])
  assert.deepEqual(inferred.artifacts.map(({ timeSec }) => timeSec), [0.5, 1.5, undefined])

  const fallback = await job('preview', { plan, mode: 'stills' })
  assert.deepEqual(fallback.artifacts.map(({ label }) => label), ['미리보기 1', '한눈에보기'])
})

test('20초 합성 원본을 작업 API로 렌더해 단계별 경과 시간을 기록한다', { timeout: 180_000 }, async (t) => {
  const f = await fixture(t)
  if (!f) return
  const { tools, nativeCtx, source, mask, plan, job } = f
  await tools.ffmpeg(['-y', '-v', 'error', '-f', 'lavfi', '-i', 'testsrc2=s=540x960:r=30:d=20',
    '-f', 'lavfi', '-i', 'sine=f=500:d=20:r=48000', '-c:v', 'h264_videotoolbox',
    '-c:a', 'aac', '-b:a', '192k', source], nativeCtx)
  await tools.ffmpeg(['-y', '-v', 'error', '-f', 'lavfi', '-i',
    'color=black:s=54x96:r=30:d=20,drawbox=x=0:y=0:w=27:h=96:color=white:t=fill',
    '-c:v', 'ffv1', '-pix_fmt', 'gray', mask], nativeCtx)
  const benchmark = await job('render', { outputName: '20초 합성 렌더', plan: { ...plan, source: { ...plan.source, durationSec: 20 },
    items: [
      { id: 'title', sceneId: 'fx.title-basic', start: 0, end: 20, params: { text: '합성 영상' } },
      { id: 'behind', sceneId: 'fx.title-basic', layer: 'behind', start: 0, end: 20, params: { text: '사람 뒤 제목' } },
      { id: 'zoom', sceneId: 'camera.zoom-in', start: 3, end: 10, params: { scale: 1.5 } },
    ],
  } })
  const final = benchmark.artifacts[0].path
  const { stdout } = await tools.ffprobe(['-v', 'error', '-select_streams', 'v:0',
    '-show_entries', 'stream=nb_frames,duration', '-of', 'json', final], nativeCtx)
  assert.equal(JSON.parse(stdout).streams[0].nb_frames, '600')
  assert.ok(Math.abs(Number(JSON.parse(stdout).streams[0].duration) - 20) <= 1 / 30)
  t.diagnostic(JSON.stringify({ benchmark: benchmark.timings, frames: 600 }))
})

test('효과음이 한 프레임 안에 시작하고 음성 크기를 유지한다', { timeout: 90_000 }, async (t) => {
  const f = await fixture(t)
  if (!f) return
  const { buildEffectBus } = require('../src/main/engine/render/sound-effects.ts')
  const { directory, tools, nativeCtx, source, plan, job } = f
  const speech = join(directory, 'speech.aiff')
  execFileSync('/usr/bin/say', ['-o', speech, 'We are recording a short audio test.'])
  await tools.ffmpeg(['-y', '-v', 'error', '-f', 'lavfi', '-i', 'color=black:s=320x568:r=30:d=5',
    '-i', speech, '-af', 'volume=0.42,adelay=1400:all=1,apad',
    '-t', '5', '-c:v', 'h264_videotoolbox', '-c:a', 'aac', '-ar', '48000', '-ac', '2', source], nativeCtx)
  const cue = 0.6
  const items = [
    { id: 'title', sceneId: 'fx.title-basic', start: cue, end: 1, params: { text: '시작', sfx: 'reelycut-whoosh-1' } },
    { id: 'second', sceneId: 'fx.title-basic', start: 0.65, end: 1.1, params: { text: '중복', sfx: 'reelycut-whoosh-1' } },
    { id: 'muted', sceneId: 'fx.title-basic', start: 1, end: 1.3, params: { text: '무음', sfx: false } },
  ]
  const result = await job('render', { plan: { ...plan, items }, outputName: '효과음 시험' })
  const output = result.artifacts.find(({ kind }) => kind === 'video').path
  const used = JSON.parse(await readFile(result.artifacts.find(({ kind }) => kind === 'json').path, 'utf8'))
  assert.equal(used.sfx, true)
  assert.equal(used.items[0].params.sfx, 'reelycut-whoosh-1')
  assert.equal(used.items[2].params.sfx, false)
  const check = await tools.ffprobe(['-v', 'error', '-select_streams', 'a:0', '-show_entries',
    'stream=codec_name,sample_rate,channels', '-of', 'json', output], nativeCtx)
  assert.deepEqual(JSON.parse(check.stdout).streams[0], { codec_name: 'aac', sample_rate: '48000', channels: 2 })
  const decoded = join(directory, 'onset.pcm')
  await tools.ffmpeg(['-y', '-v', 'error', '-i', output, '-t', '1.39', '-ar', '48000', '-ac', '1', '-f', 's16le', decoded], nativeCtx)
  const audio = await readFile(decoded)
  let onset = -1
  let late = 0
  for (let i = 0; i < audio.length; i += 2) {
    const level = Math.abs(audio.readInt16LE(i))
    if (onset < 0 && level > 32) onset = i / 2 / 48000
    if (i / 2 / 48000 > 0.94) late = Math.max(late, level)
  }
  assert.ok(Math.abs(onset - cue) <= 1 / 30, `시작: ${onset}s`)
  assert.ok(late < 32, `꺼 둔 신호 크기: ${late}`)

  const bus = buildEffectBus(Array.from({ length: 5 }, (_, index) =>
    ({ time: 0.5 + index * 0.18, sound: 'correct', gain: 1 })), 0, 5)
  const wet = join(directory, 'fx.wav')
  const effectsSample = resolve(__dirname, '../../../packages/sounds/correct.wav')
  await tools.ffmpeg(['-y', '-v', 'error', '-i', effectsSample, '-filter_complex', bus.filters.join(';'),
    '-map', '[scFX]', '-t', '5', '-c:a', 'pcm_s16le', wet], nativeCtx)
  async function loudness(path, speechOnly = false) {
    const { stderr } = await tools.ffmpeg(['-hide_banner', '-i', path, '-af',
      `${speechOnly ? 'atrim=start=1.35,' : ''}loudnorm=I=-18:print_format=json`, '-vn', '-f', 'null', '-'], nativeCtx)
    const value = /"input_i"\s*:\s*"(-?[\d.]+)"/.exec(stderr)?.[1]
    assert.ok(value, stderr)
    return Number(value)
  }
  const [effectLufs, voiceBefore, voiceAfter] = await Promise.all([
    loudness(wet), loudness(source, true), loudness(output, true),
  ])
  assert.ok(effectLufs <= -18)
  assert.ok(Math.abs(voiceBefore - voiceAfter) <= 0.5)
  t.diagnostic(JSON.stringify({ onset, effectLufs, voiceBefore, voiceAfter }))
})

test('색 보정 세 가지가 지정 구간의 픽셀만 바꾼다', async (t) => {
  const f = await fixture(t)
  if (!f) return
  const { directory, tools, nativeCtx, source, plan, job } = f
  await tools.ffmpeg(['-y', '-v', 'error', '-f', 'lavfi', '-i', 'color=c=0x907060:s=320x568:r=30:d=4',
    '-c:v', 'h264_videotoolbox', source], nativeCtx)
  const items = ['warm', 'mono', 'vivid'].map((effect, index) => ({
    id: effect, sceneId: `grade.${effect}`, start: index + 0.5, end: index + 1.3, params: {},
  }))
  const result = await job('render', { plan: { ...plan, items }, outputName: '색 보정 시험' })
  const file = result.artifacts.find(({ kind }) => kind === 'video').path
  async function pixel(time) {
    await tools.ffmpeg(['-y', '-v', 'error', '-ss', String(time), '-i', file, '-frames:v', '1',
      '-vf', 'scale=2:2', '-f', 'rawvideo', '-pix_fmt', 'rgb24', join(directory, 'grade.rgb')], nativeCtx)
    return [...(await readFile(join(directory, 'grade.rgb'))).subarray(0, 3)]
  }
  const regular = await pixel(0.2)
  const warm = await pixel(0.8)
  const mono = await pixel(1.8)
  const vivid = await pixel(2.8)
  const after = await pixel(3.7)
  const range = (rgb) => Math.max(...rgb) - Math.min(...rgb)
  t.diagnostic(JSON.stringify({ regular, warm, mono, vivid, after }))
  assert.ok(warm[0] - warm[2] > regular[0] - regular[2] + 5)
  assert.ok(range(mono) <= 3)
  assert.ok(range(vivid) > range(regular) + 8)
  assert.ok(after.every((value, i) => Math.abs(value - regular[i]) <= 3))
})

test('화면 맞추기 결과에 움직이는 룩을 적용해도 도입부가 끝나면 맞춘 화면을 유지한다', { timeout: 75_000 }, async (t) => {
  const f = await fixture(t)
  if (!f) return
  const { directory, tools, nativeCtx, source, plan, job, project } = f
  const paths = enginePaths(directory)
  const jobId = '01ARZ3NDEKTSV4RRFFQ69G5FAV'
  const reframed = paths.artifact(project.id, jobId, 'reframe.mp4').file
  await mkdir(dirname(reframed), { recursive: true })
  await tools.ffmpeg(['-y', '-v', 'error', '-f', 'lavfi', '-i', 'color=black:s=360x640:r=30:d=1',
    '-c:v', 'h264_videotoolbox', source], nativeCtx)
  await tools.ffmpeg(['-y', '-v', 'error', '-f', 'lavfi', '-i',
    'color=c=0xC7CFDB:s=360x640:r=30:d=1,drawgrid=w=24:h=24:t=1:c=0x192830,drawbox=x=80:y=100:w=100:h=60:c=0x638AAB:t=fill',
    '-c:v', 'h264_videotoolbox', reframed], nativeCtx)
  await writeFile(paths.project(project.id).analysisInfo.file, JSON.stringify({
    schemaVersion: 1, steps: { reframe: { jobId } }, reframe: { applied: true, reason: 'landscape' },
  }))
  const hashes = new Map()
  let afterOpening
  for (const preset of ['clean', 'fast-open', 'calm-open', 'typewriter']) {
    const { artifacts } = await job('preview', { mode: 'stills', width: 240, times: [0.067, 0.9],
      plan: { ...plan, source: { ...plan.source, durationSec: 1 }, theme: { preset }, items: [] } })
    const frames = artifacts.filter(({ timeSec }) => timeSec !== undefined)
    assert.equal(frames.length, 2)
    hashes.set(preset, createHash('sha256').update(await readFile(frames[0].path)).digest('hex'))
    const decoded = join(directory, `${preset}.rgb`)
    await tools.ffmpeg(['-y', '-v', 'error', '-i', frames[1].path, '-f', 'rawvideo', '-pix_fmt', 'rgb24', decoded], nativeCtx)
    const settled = await readFile(decoded)
    if (!afterOpening) {
      assert.ok(settled.some((channel) => channel > 180))
      afterOpening = settled
    }
    assert.equal(settled.length, afterOpening.length)
    const delta = settled.reduce((sum, byte, index) => sum + Math.abs(byte - afterOpening[index]), 0) / settled.length
    t.diagnostic(`${preset}: 도입부가 끝난 뒤 채널별 평균 차이 ${delta.toFixed(3)}/255`)
    assert.ok(delta <= 1, preset)
  }
  assert.equal(new Set(hashes.values()).size, 4)
})

test('사람 마스크가 글자 전체를 가리면 앞 층으로 옮기고 경고한다', { timeout: 80_000 }, async (t) => {
  const f = await fixture(t)
  if (!f) return
  const { tools, nativeCtx, source, mask, plan, job } = f
  await tools.ffmpeg(['-y', '-v', 'error', '-f', 'lavfi', '-i', 'color=black:s=320x568:r=30:d=1',
    '-c:v', 'h264_videotoolbox', source], nativeCtx)
  await tools.ffmpeg(['-y', '-v', 'error', '-f', 'lavfi', '-i', 'color=white:s=54x96:r=30:d=1',
    '-c:v', 'ffv1', '-pix_fmt', 'gray', mask], nativeCtx)
  const result = await job('render', { plan: { ...plan, source: { ...plan.source, durationSec: 1 }, sfx: false, items: [
    { id: 'behind', sceneId: 'title.behind', start: 0, end: 1, params: { text: '짧은 제목' } },
  ] }, outputName: '앞으로 이동' })
  assert.ok(result.warnings.includes('사람 뒤 글자를 둘 자리가 없어 앞에 표시했어요'))
  const used = result.artifacts.find(({ kind }) => kind === 'json').path
  assert.equal(JSON.parse(await readFile(used, 'utf8')).items[0].layer, 'front')
  const audit = JSON.parse(await readFile(join(dirname(dirname(used)), 'layout.json'), 'utf8'))
  assert.equal(audit.behind[0].position, 'front')
  assert.ok(audit.behind[0].candidates.every(({ ratio }) => ratio === 0))
  const final = result.artifacts.find(({ kind }) => kind === 'video').path
  const pixels = join(dirname(used), 'fallback.gray')
  await tools.ffmpeg(['-y', '-v', 'error', '-ss', '0.8', '-i', final, '-frames:v', '1',
    '-vf', 'scale=108:192', '-pix_fmt', 'gray', '-f', 'rawvideo', pixels], nativeCtx)
  assert.ok((await readFile(pixels)).filter((value) => value > 180).length > 30)

})

test('사람 뒤 제목과 앞 자막의 시간이 겹쳐도 같은 상자를 쓰지 않는다', { timeout: 80_000 }, async (t) => {
  const f = await fixture(t)
  if (!f) return
  const { directory, project, tools, nativeCtx, source, mask, plan, job } = f
  await tools.ffmpeg(['-y', '-v', 'error', '-f', 'lavfi', '-i', 'color=black:s=320x568:r=30:d=2',
    '-c:v', 'h264_videotoolbox', source], nativeCtx)
  await tools.ffmpeg(['-y', '-v', 'error', '-f', 'lavfi', '-i', 'color=black:s=54x96:r=30:d=2',
    '-c:v', 'ffv1', '-pix_fmt', 'gray', mask], nativeCtx)
  const analysis = join(directory, 'projects', project.id, 'analysis')
  await writeFile(join(analysis, 'transcript.json'), JSON.stringify({ segments: [
    { start: 0, end: 1.5, words: [{ start: 0, end: 1.5, text: '앞 자막' }] },
  ] }))
  await writeFile(join(analysis, 'track.json'), JSON.stringify({ fps: 30, frames: [] }))
  const result = await job('render', { plan: { ...plan, sfx: false, items: [
    { id: 'behind', layer: 'behind', sceneId: 'title.behind', start: 0, end: 2, params: { text: '뒤 제목' } },
    { id: 'caption', sceneId: 'caption.pop', start: 0, end: 2, params: { position: 'top' } },
  ] }, outputName: '층 사이 충돌 검사' })
  const used = result.artifacts.find(({ kind }) => kind === 'json').path
  const audit = JSON.parse(await readFile(join(dirname(dirname(used)), 'layout.json'), 'utf8'))
  const { intersectBoxes } = require('../src/main/engine/render/layout.ts')
  assert.equal(audit.behind[0].ratio, 1)
  assert.notEqual(audit.behind[0].position, 'top')
  assert.equal(intersectBoxes(audit.layouts[0][0].box, audit.layouts[1][0].box), false)
})

test('스포트라이트 두 프리셋의 글자는 머리 위에서 자막과 제목을 피한다', { timeout: 80_000 }, async (t) => {
  const f = await fixture(t)
  if (!f) return
  const { tools, nativeCtx, source, mask, plan, job } = f
  await tools.ffmpeg(['-y', '-v', 'error', '-f', 'lavfi', '-i', 'color=black:s=320x568:r=30:d=2',
    '-c:v', 'h264_videotoolbox', source], nativeCtx)
  await tools.ffmpeg(['-y', '-v', 'error', '-f', 'lavfi', '-i',
    'color=black:s=54x96:r=30:d=2,drawbox=x=20:y=45:w=14:h=24:color=white:t=fill',
    '-c:v', 'ffv1', '-pix_fmt', 'gray', mask], nativeCtx)
  const analysis = dirname(source)
  await writeFile(join(analysis, 'track.json'), JSON.stringify({ fps: 30, frames: Array.from({ length: 60 }, (_, frame) => ({
    t: frame / 30, face: { cx: 0.5, cy: 0.6, w: 0.23, h: 0.22, score: 1 },
  })) }))
  await writeFile(join(analysis, 'transcript.json'), JSON.stringify({ segments: [
    { start: 0, end: 2, words: [{ start: 0, end: 2, text: '겹침을 확인하는 자막' }] },
  ] }))
  const { intersectBoxes } = require('../src/main/engine/render/layout.ts')
  for (const { presetId, crowded } of [{ presetId: 'spot' }, { presetId: 'sparkle' }, { presetId: 'sparkle', crowded: true }]) {
    const result = await job('preview', { mode: 'stills', width: 240, times: [1],
      plan: { ...plan, sfx: false, items: [
        { id: 'spotlight', sceneId: 'fx.spotlight', presetId, start: 0, end: 2, params: {} },
        { id: 'title', sceneId: 'title.behind', start: 0, end: 2, params: { text: '다른 제목' } },
        { id: 'caption', sceneId: 'caption.pop', start: 0, end: 2, params: { position: 'top' } },
        ...(crowded ? [
          { id: 'headline', sceneId: 'title.headline-card', start: 0, end: 2, params: { height: 0.48 } },
        ] : []),
      ] } })
    const audit = JSON.parse(await readFile(join(analysis, '..', 'jobs', result.id, 'layout.json'), 'utf8'))
    const spotlight = audit.behind.find(({ id }) => id.startsWith('spotlight-'))
    const all = audit.layouts.flatMap((spans) => spans ?? [])
    assert.equal(spotlight.position, crowded ? 'hidden' : 'top', presetId)
    if (crowded) {
      assert.ok(all.every(({ box }) => box.y >= 0.48 || box.y + box.height <= 0.08), '고정 헤드라인과 겹치지 않는다')
    } else {
      assert.ok(spotlight.ratio >= 0.7, presetId)
    }
    assert.ok(all.length >= (crowded ? 2 : 3))
    for (const [index, span] of all.entries()) {
      assert.ok(all.slice(index + 1).every((other) => span.start >= other.end || other.start >= span.end ||
        !intersectBoxes(span.box, other.box)), presetId)
    }
  }
})
