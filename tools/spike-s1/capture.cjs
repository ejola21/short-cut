const { createHash } = require('node:crypto')
const { mkdir, writeFile } = require('node:fs/promises')
const path = require('node:path')
const { app, BrowserWindow } = require('electron')

const [method, mode = 'full'] = process.argv.slice(2)
const width = 1080
const height = 1920
const fps = 30
const count = 60 * fps
const timeoutMs = 5000
const bounds = { x: 0, y: 0, width, height }
const out = path.join(__dirname, 'out', method ?? '')
const stats = { discardedImages: 0 }
const captureSizes = new Set()

app.commandLine.appendSwitch('force-device-scale-factor', '1')
if (method === 'offscreen') app.disableHardwareAcceleration()

function readFrame(image) {
  if (image.isEmpty()) return null
  const size = image.getSize()
  captureSizes.add(`${size.width}×${size.height} (${image.getScaleFactors().join(', ')})`)
  if (method === 'capture-page' && size.width === 2 * width && size.height === 2 * height) {
    image = image.resize({ width, height, quality: 'best' })
  } else if (size.width !== width || size.height !== height) {
    throw new Error(`캡처 크기가 ${size.width}×${size.height}입니다. ${width}×${height}가 필요합니다.`)
  }

  const bitmap = image.toBitmap()
  const sample = (x, y, channel) => bitmap[(y * width + x) * 4 + channel]
  if (sample(36, 36, 3) !== 255 || sample(60, 36, 3) !== 255 ||
      sample(36, 36, 0) > 16 || sample(60, 36, 0) < 240) return null

  let index = 0
  for (let bit = 0; bit < 11; bit++) {
    if (sample(84 + bit * 24, 36, 0) > 127) index |= 1 << bit
  }
  return {
    index,
    image,
    bitmap,
    alpha: [sample(0, 0, 3), sample(60, 100, 3), sample(36, 36, 3)],
  }
}

function match(image, index) {
  const frame = readFrame(image)
  if (frame?.index === index) {
    if (frame.alpha.join(',') !== '0,128,255') {
      throw new Error(`투명도 검증 실패. 프레임 ${index}, 알파 ${frame.alpha.join(', ')}`)
    }
    return frame
  }
  stats.discardedImages++
}

function seek(contents, time) {
  return contents.executeJavaScript(`window.seek(${time})`)
}

async function capturePage(contents, time, index) {
  await seek(contents, time)
  const signal = AbortSignal.timeout(timeoutMs)
  while (!signal.aborted) {
    // 스타일 반영 뒤 한 번 더 브라우저 프레임 경계를 지난다.
    await contents.executeJavaScript(
      'new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve())))',
    )
    const image = await contents.capturePage(bounds, { stayHidden: true, stayAwake: true })
    const frame = match(image, index)
    if (frame) return frame
  }
  throw new Error(`capturePage에서 프레임 ${index}를 받지 못했습니다.`)
}

function capturePaint(contents, time, index) {
  return new Promise((resolve, reject) => {
    const timeout = setTimeout(() => finish(new Error(`paint에서 프레임 ${index}를 받지 못했습니다.`)), timeoutMs)
    const finish = (error, frame) => {
      clearTimeout(timeout)
      contents.off('paint', onPaint)
      if (error) reject(error)
      else resolve(frame)
    }
    const onPaint = (_event, _dirtyRect, image) => {
      try {
        const frame = match(image, index)
        if (frame) finish(null, frame)
      } catch (error) {
        finish(error)
      }
    }
    contents.on('paint', onPaint)
    void seek(contents, time).then(() => contents.invalidate()).catch(finish)
  })
}

async function run() {
  if (!['offscreen', 'capture-page'].includes(method) || !['full', 'probe'].includes(mode)) {
    throw new Error('사용법: electron tools/spike-s1/capture.cjs offscreen|capture-page [full|probe]')
  }
  const offscreen = method === 'offscreen'
  const window = new BrowserWindow({
    width,
    height,
    useContentSize: true,
    enableLargerThanScreen: true,
    show: false,
    frame: false,
    transparent: true,
    backgroundColor: '#00000000',
    webPreferences: { offscreen, backgroundThrottling: false },
  })
  await window.loadFile(path.join(__dirname, 'scene.html'))
  const contents = window.webContents
  if (offscreen) contents.setFrameRate(60)
  const capture = offscreen ? capturePaint : capturePage

  const hashes = new Map()
  const samples = [0, 12.345, 59.9]
  for (const time of [...samples, ...samples]) {
    const frame = await capture(contents, time, Math.floor(time * fps + 1e-7))
    const hash = createHash('sha256').update(frame.bitmap).digest('hex')
    if (hashes.has(time) && hashes.get(time) !== hash) {
      throw new Error(`같은 시각 ${time}초의 픽셀 해시가 달라졌습니다.`)
    }
    hashes.set(time, hash)
  }
  console.log(JSON.stringify({
    method, sizes: [...captureSizes], hashes: Object.fromEntries(hashes), alpha: [0, 128, 255],
  }))

  if (mode === 'full') {
    const directory = path.join(out, 'frames')
    await mkdir(directory, { recursive: true })
    stats.discardedImages = 0
    const start = performance.now()
    for (let index = 0; index < count; index++) {
      const { image } = await capture(contents, index / fps, index)
      await writeFile(path.join(directory, `frame-${String(index).padStart(4, '0')}.png`), image.toPNG())
      if ((index + 1) % 300 === 0) console.log(`저장한 프레임 ${index + 1}/${count}`)
    }
    const result = {
      method,
      frames: count,
      captureSeconds: (performance.now() - start) / 1000,
      discardedImages: stats.discardedImages,
      mainPeakRssKiB: process.resourceUsage().maxRSS,
      sizes: [...captureSizes],
      hashes: Object.fromEntries(hashes),
    }
    await writeFile(path.join(out, 'capture.json'), JSON.stringify(result, null, 2))
    console.log(JSON.stringify(result))
  }
  window.destroy()
}

// 메인 루프가 정상적인 시간을 넘어 멈추면 실패 상태로 끝낸다.
const watchdog = setTimeout(() => {
  console.error('캡처 작업이 5분 안에 응답하지 않았습니다.')
  app.exit(1)
}, 300_000)

void app.whenReady().then(run).then(() => {
  clearTimeout(watchdog)
  app.exit(0)
}).catch((error) => {
  console.error(error)
  app.exit(1)
})
