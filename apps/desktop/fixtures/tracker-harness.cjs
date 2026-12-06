const { app } = require('electron')
const { mkdir, writeFile } = require('node:fs/promises')
const { join, resolve } = require('node:path')
const { setTimeout: pause } = require('node:timers/promises')
const { createTrackingWindow } = require('../out/main/tracker.js')
const { trackVideo } = require('../src/main/engine/analysis/track-video.ts')
const { createNativeTools } = require('../src/main/engine/native-tools.ts')
const { nativePaths } = require('../src/main/engine/paths.ts')
const { startEngine } = require('../src/main/engine/service.ts')
const { generate, width, height, fps } = require('./synthetic-face.cjs')

const [, , directory, mode = 'compare', argument, sourceFps = String(fps)] = process.argv
const resources = resolve(__dirname, '../../..')
const openTrackingWindow = createTrackingWindow(resources)
const tools = createNativeTools(nativePaths(directory, resources))
const ctx = {
  cwd: directory, signal: new AbortController().signal, log: { error: console.error, info: console.log },
  trackChild: () => () => {},
}
app.setPath('userData', join(directory, 'electron'))
app.on('window-all-closed', () => {})

async function main() {
  const source = join(directory, 'source.mkv')
  const raw = join(directory, 'frames.rgb')
  const count = mode === 'compare' ? Number(argument ?? 60) : 300
  await generate(raw, count)
  const format = ['-f', 'rawvideo', '-pixel_format', 'rgb24', '-video_size', `${width}x${height}`, '-framerate', sourceFps]
  const audio = mode === 'full' ? ['-i', argument, '-map', '0:v:0', '-map', '1:a:0', '-t', String(count / fps), '-c:a', 'pcm_s16le'] : []
  await tools.ffmpeg(['-y', '-v', 'error', ...format, '-i', raw, ...audio, '-c:v', 'ffv1', '-pix_fmt', 'bgr0', source], ctx)

  if (mode === 'compare') {
    const results = {}
    for (const delegate of ['GPU', 'CPU']) {
      const track = join(directory, `track-${delegate}.json`)
      const mask = join(directory, `mask-${delegate}.mkv`)
      results[delegate] = await trackVideo(tools, openTrackingWindow, source, track, mask, ctx, () => {}, [delegate])
      await tools.ffmpeg(['-y', '-v', 'error', '-i', mask, '-pix_fmt', 'gray', '-f', 'rawvideo', join(directory, `mask-${delegate}.gray`)], ctx)
    }
    await writeFile(join(directory, 'metrics.json'), JSON.stringify(results))
    return
  }

  const engine = await startEngine({ dataDirectory: join(directory, 'engine'), engineVersion: 'test',
    resourcesDirectory: resources, openTrackingWindow })
  const call = (method, path, body) => engine.route({ method, url: new URL(path, 'http://localhost'), body })
  try {
    const project = (await call('POST', '/v1/projects', { kind: 'reel', sourcePath: source })).body
    const submitted = (await call('POST', '/v1/jobs', { projectId: project.id, type: 'analyze', input: {} })).body
    for (let attempt = 0; attempt < 3600; attempt++) {
      const { body: job } = await call('GET', `/v1/jobs/${submitted.id}`)
      if (job.status !== 'working') {
        const analysis = join(directory, 'engine', 'projects', project.id, 'analysis')
        await writeFile(join(directory, 'metrics.json'), JSON.stringify({ job, analysis }))
        if (job.status !== 'completed') throw new Error(JSON.stringify(job.error))
        return
      }
      await pause(25)
    }
    throw new Error('전체 분석이 시간 안에 끝나지 않았습니다.')
  } finally {
    await engine.stop()
  }
}

app.whenReady().then(async () => {
  await mkdir(directory, { recursive: true })
  await main()
}).then(() => app.exit(0), (error) => {
  console.error(error)
  app.exit(1)
})
