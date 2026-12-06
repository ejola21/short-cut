const assert = require('node:assert/strict')
const { spawn, spawnSync } = require('node:child_process')
const { once } = require('node:events')
const { createReadStream, mkdirSync } = require('node:fs')
const path = require('node:path')
const { Readable } = require('node:stream')
const { pipeline } = require('node:stream/promises')

const [action, method] = process.argv.slice(2)
const out = path.join(__dirname, 'out')
const source = path.join(out, 'source.mp4')
const directory = path.join(out, method ?? '')
const output = path.join(directory, 'composited.mp4')
const count = 1800
const fps = 30
const ffmpegFlags = ['-hide_banner', '-v', 'error', '-nostdin']

function command(program, args) {
  const result = spawnSync(program, args, { stdio: ['ignore', 'pipe', 'inherit'] })
  if (result.error) throw result.error
  assert.equal(result.status, 0, `${program} 실행 실패`)
  return result.stdout
}

function createSource() {
  mkdirSync(out, { recursive: true })
  command('ffmpeg', [
    ...ffmpegFlags, '-y',
    '-f', 'lavfi', '-i', 'testsrc=size=1080x1920:rate=30:duration=60',
    '-f', 'lavfi', '-i', 'sine=frequency=440:sample_rate=48000:duration=60',
    '-c:v', 'h264_videotoolbox', '-allow_sw', '0', '-pix_fmt', 'yuv420p', '-b:v', '12M',
    '-c:a', 'aac', '-b:a', '128k', source,
  ])
  console.log(source)
}

async function* pngs() {
  for (let index = 0; index < count; index++) {
    const name = `frame-${String(index).padStart(4, '0')}.png`
    yield* createReadStream(path.join(directory, 'frames', name))
  }
}

async function compose() {
  const start = performance.now()
  const child = spawn('ffmpeg', [
    ...ffmpegFlags, '-y', '-i', source,
    '-f', 'image2pipe', '-framerate', String(fps), '-c:v', 'png', '-i', 'pipe:0',
    '-filter_complex', '[0:v][1:v]overlay=shortest=1:alpha=straight[video]',
    '-map', '[video]', '-map', '0:a:0',
    '-c:v', 'h264_videotoolbox', '-allow_sw', '0', '-pix_fmt', 'yuv420p', '-b:v', '12M',
    '-fps_mode', 'passthrough', '-c:a', 'copy', '-movflags', '+faststart', output,
  ], { stdio: ['pipe', 'inherit', 'inherit'] })
  const closed = once(child, 'close')
  try {
    const [, [status]] = await Promise.all([pipeline(Readable.from(pngs()), child.stdin), closed])
    assert.equal(status, 0, '영상 합성에 실패했습니다.')
  } catch (error) {
    child.kill()
    throw error
  }
  console.log(JSON.stringify({ method, composeSeconds: (performance.now() - start) / 1000, output }))
}

function probe(file) {
  return JSON.parse(command('ffprobe', [
    '-v', 'error', '-count_frames', '-show_entries',
    'stream=codec_name,codec_type,width,height,avg_frame_rate,time_base,duration,nb_read_frames,sample_rate',
    '-of', 'json', file,
  ])).streams
}

function audioHash(file) {
  return command('ffmpeg', [
    ...ffmpegFlags, '-i', file, '-map', '0:a:0', '-c:a', 'copy', '-f', 'hash', '-hash', 'sha256', '-',
  ]).toString().trim()
}

function verify() {
  const [video, audio] = probe(output)
  const [, sourceAudio] = probe(source)
  assert.deepEqual(
    [video.codec_name, video.width, video.height, video.avg_frame_rate, Number(video.duration), Number(video.nb_read_frames)],
    ['h264', 1080, 1920, '30/1', 60, count],
  )
  assert.deepEqual(audio, sourceAudio)
  const hash = audioHash(output)
  assert.equal(hash, audioHash(source))

  const timestamps = JSON.parse(command('ffprobe', [
    '-v', 'error', '-select_streams', 'v:0', '-show_frames',
    '-show_entries', 'frame=best_effort_timestamp', '-of', 'json', output,
  ])).frames
  const [numerator, denominator] = video.time_base.split('/').map(Number)
  assert.equal(timestamps.length, count)
  timestamps.forEach(({ best_effort_timestamp: pts }, index) => {
    assert.equal(pts * numerator * fps, index * denominator, `타임스탬프 오류. 프레임 ${index}`)
  })

  const cells = 13
  const markers = command('ffmpeg', [
    ...ffmpegFlags, '-i', output, '-map', '0:v:0', '-an', '-fps_mode', 'passthrough',
    '-vf', 'crop=312:24:24:24,scale=13:1:flags=neighbor,format=gray', '-f', 'rawvideo', '-',
  ])
  assert.equal(markers.length, count * cells)
  for (let index = 0; index < count; index++) {
    const pixel = (cell) => markers[index * cells + cell]
    assert.ok(pixel(0) < 64 && pixel(1) > 191, `기준 칸 손상. 프레임 ${index}`)
    let decoded = 0
    for (let bit = 0; bit < 11; bit++) {
      if (pixel(bit + 2) > 127) decoded |= 1 << bit
    }
    assert.equal(decoded, index, `프레임 번호 불일치. 위치 ${index}`)
  }
  console.log(JSON.stringify({
    method, video, audio, audioHash: hash, verifiedMarkers: count, verifiedTimestamps: timestamps.length,
  }))
}

async function run() {
  if (action === 'source') return createSource()
  if (['offscreen', 'capture-page'].includes(method)) {
    if (action === 'compose') return compose()
    if (action === 'verify') return verify()
  }
  throw new Error('사용법: node tools/spike-s1/video.cjs source 또는 compose|verify offscreen|capture-page')
}

void run().catch((error) => {
  console.error(error)
  process.exitCode = 1
})
