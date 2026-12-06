const { app, BrowserWindow, session } = require('electron')
const { createServer } = require('node:http')
const { createReadStream } = require('node:fs')
const { writeFile } = require('node:fs/promises')
const path = require('node:path')

const [assets, models, frames, output, delegate = 'CPU'] = process.argv.slice(2)
app.commandLine.appendSwitch('disable-background-networking')

async function run() {
  const routes = new Map([
    ['/bench.html', [path.join(__dirname, 'vision-web.html'), 'text/html']],
    ['/vision_bundle.mjs', [path.join(assets, 'vision_bundle.mjs'), 'text/javascript']],
    ['/frames.rgb', [frames, 'application/octet-stream']],
    ['/face.tflite', [path.join(models, 'face.tflite'), 'application/octet-stream']],
    ['/selfie.tflite', [path.join(models, 'selfie.tflite'), 'application/octet-stream']],
  ])
  for (const stem of ['vision_wasm_internal', 'vision_wasm_module_internal']) {
    routes.set(`/wasm/${stem}.js`, [path.join(assets, 'wasm', stem + '.js'), 'text/javascript'])
    routes.set(`/wasm/${stem}.wasm`, [path.join(assets, 'wasm', stem + '.wasm'), 'application/wasm'])
  }
  const server = createServer((request, response) => {
    const route = routes.get(request.url)
    if (!route) {
      response.writeHead(404).end()
      return
    }
    const input = createReadStream(route[0])
    input.on('error', () => response.destroy())
    response.setHeader('Content-Type', route[1])
    input.pipe(response)
  })
  await new Promise((resolve, reject) => {
    server.once('error', reject)
    server.listen(0, '127.0.0.1', resolve)
  })
  const origin = `http://127.0.0.1:${server.address().port}`
  let blocked = 0
  session.defaultSession.webRequest.onBeforeRequest(({ url }, callback) => {
    const cancel = !url.startsWith(`${origin}/`) && !url.startsWith(`blob:${origin}/`)
    if (cancel) blocked++
    callback({ cancel })
  })
  const window = new BrowserWindow({
    show: false,
    webPreferences: { contextIsolation: true, sandbox: true, backgroundThrottling: false },
  })
  try {
    await window.loadURL(`${origin}/bench.html`)
    const records = await window.webContents.executeJavaScript(
      `window.runBenchmark(${JSON.stringify(delegate)})`,
    )
    await writeFile(output, JSON.stringify({ blocked, records }))
    // JSON으로 수백 MiB를 직렬화하지 않도록 마스크를 작은 바이너리 조각으로 받는다.
    const count = records.length
    const masks = Buffer.alloc(count * 540 * 360)
    for (let offset = 0; offset < count; offset += 15) {
      const chunk = await window.webContents.executeJavaScript(`window.maskChunk(${offset}, 15)`)
      Buffer.from(chunk).copy(masks, offset * 540 * 360)
    }
    await writeFile(output.replace(/\.json$/, '.mask'), masks)
  } finally {
    window.destroy()
    server.close()
  }
}

const watchdog = setTimeout(() => { console.error('웹 모델 측정 시간이 초과되었습니다.'); app.exit(1) }, 180_000)
app.whenReady().then(run).then(() => { clearTimeout(watchdog); app.exit(0) }, (error) => {
  console.error(error)
  app.exit(1)
})
