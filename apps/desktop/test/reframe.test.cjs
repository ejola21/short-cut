const assert = require('node:assert/strict')
const { test } = require('node:test')
const { access, mkdtemp, readFile, rm } = require('node:fs/promises')
const { tmpdir } = require('node:os')
const { join, resolve } = require('node:path')
const { planReframe, reframeVideo } = require('../src/main/engine/analysis/reframe.ts')
const { availableH264Encoders, probeVideo } = require('../src/main/engine/analysis/cut-video.ts')
const { createNativeTools } = require('../src/main/engine/native-tools.ts')
const { nativePaths } = require('../src/main/engine/paths.ts')

function track(width, centers = [0.5]) {
  return { schemaVersion: 1, analysisWidth: 540, fps: 30, frames: centers.map((cx, i) => ({
    t: i / 30, face: cx == null ? null : { cx, cy: 0.4, w: width, h: 0.2, score: 1 },
  })) }
}

test('가로와 가까운 얼굴은 27%로 맞추고 평소 얼굴 크기의 세로 영상은 건너뛴다', () => {
  for (const [source, width, reason] of [
    [{ width: 1280, height: 720 }, 0.15, 'landscape'],
    [{ width: 720, height: 1280 }, 0.6, 'close_face'],
  ]) {
    const result = planReframe(source, track(width), true)
    assert.equal(result.decision.reason, reason)
    assert.ok(Math.abs(result.geometry.frames[0].face.w - 0.27) < 0.002)
  }
  const portrait = { width: 720, height: 1280 }
  assert.deepEqual(planReframe(portrait, track(1 / 3), true).decision, { applied: false, reason: 'portrait' })
  assert.deepEqual(planReframe(portrait, track(0.6), false).decision, { applied: false, reason: 'disabled' })
})

test('얼굴 검출이 잠깐 끊겨도 화면 위치를 부드럽게 바꾼다', () => {
  const result = planReframe({ width: 1280, height: 720 }, track(0.12,
    [...Array(15).fill(0.35), null, null, ...Array(15).fill(0.65)]), true)
  const positions = result.geometry.offsets.map(({ x }) => x)
  assert.ok(positions[0] - positions.at(-1) > 100)
  assert.ok(positions.slice(1).every((x, index) => Math.abs(x - positions[index]) < 50))
  assert.equal(result.geometry.frames[15].face, null)
})

test('합성 영상의 얼굴 너비와 사람 영역을 같은 배율로 맞추고 알맞은 영상은 새로 만들지 않는다', { timeout: 40_000 }, async (t) => {
  const directory = await mkdtemp(join(tmpdir(), 'shortcut-reframe-'))
  t.after(() => rm(directory, { recursive: true, force: true }))
  const tools = createNativeTools(nativePaths(directory, resolve(__dirname, '../../..')))
  if ((await tools.status()).ffmpeg === 'missing') return t.skip('LGPL FFmpeg·FFprobe가 있어야 확인할 수 있어요.')
  const ctx = { cwd: directory, signal: t.signal, trackChild: () => () => {}, log: { error: () => {}, info: () => {} },
    onStderrLine: (line) => t.diagnostic(line) }
  const [encoder] = await availableH264Encoders(tools, ctx)
  for (const [label, width, height, face] of [['landscape', 640, 360, 96], ['close', 360, 640, 216], ['portrait', 360, 640, 100]]) {
    const source = join(directory, `${label}.mp4`)
    const mask = join(directory, `${label}.mkv`)
    const output = { video: join(directory, `${label}-fit.mp4`), track: join(directory, `${label}-fit.json`), mask: join(directory, `${label}-fit.mkv`) }
    const box = `color=black:s=${width}x${height}:r=30:d=0.4,drawbox=x=${(width - face) / 2}:y=${height * 0.4 - face / 2}:w=${face}:h=${face}:c=white:t=fill`
    await tools.ffmpeg(['-v', 'error', '-f', 'lavfi', '-i', box, '-c:v', encoder, source], ctx)
    await tools.ffmpeg(['-v', 'error', '-f', 'lavfi', '-i', box, '-c:v', 'ffv1', '-pix_fmt', 'gray', mask], ctx)
    const before = await readFile(source)
    const tracked = track(face / width, Array(12).fill(0.5))
    const decision = await reframeVideo(tools, source, tracked, mask, output, true, ctx)
    if (label === 'portrait') {
      assert.deepEqual(decision, { applied: false, reason: 'portrait' })
      await assert.rejects(access(output.video), { code: 'ENOENT' })
      assert.deepEqual(await readFile(source), before)
      continue
    }
    const video = await probeVideo(tools, output.video, ctx)
    assert.deepEqual([video.width, video.height, video.fps], [1080, 1920, 30])
    for (const [file, stride, expected] of [[output.video, 1080, 1080 * 0.27], [output.mask, 540, 540 * 0.27]]) {
      const raw = join(directory, `${label}.gray`)
      await tools.ffmpeg(['-y', '-v', 'error', '-i', file, '-frames:v', '1', '-pix_fmt', 'gray', '-f', 'rawvideo', raw], ctx)
      const pixels = await readFile(raw)
      const widest = Math.max(...Array.from({ length: pixels.length / stride }, (_, row) =>
        pixels.subarray(row * stride, (row + 1) * stride).filter((value) => value > 225).length))
      assert.ok(Math.abs(widest - expected) / stride <= 0.01, `${label} ${file}: ${widest} px`)
      t.diagnostic(`${label} ${stride}px: ${widest} px`)
    }
  }
})
