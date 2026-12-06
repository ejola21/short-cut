const { app, BrowserWindow } = require('electron')
const { readFile, writeFile } = require('node:fs/promises')
const { dirname, join } = require('node:path')
const { animation } = require('./webp.cjs')

function imageData(png) {
  return `data:image/png;base64,${png.toString('base64')}`
}

const calls = {
  async encodeFrame(url) {
    const image = new Image()
    image.src = url
    await image.decode()
    const canvas = new OffscreenCanvas(image.width, image.height)
    canvas.getContext('2d', { alpha: false }).drawImage(image, 0, 0)
    const blob = await canvas.convertToBlob({ type: 'image/webp', quality: 0.83 })
    return { width: image.width, height: image.height, bytes: Array.from(new Uint8Array(await blob.arrayBuffer())) }
  },
  async contactSheet(tiles) {
    const canvas = document.createElement('canvas')
    const columns = 5
    const tileWidth = 192
    const tileHeight = 350
    canvas.width = columns * tileWidth
    canvas.height = Math.ceil(tiles.length / columns) * tileHeight
    const ctx = canvas.getContext('2d', { alpha: false })
    ctx.fillStyle = '#101820'
    ctx.fillRect(0, 0, canvas.width, canvas.height)
    ctx.font = '15px system-ui, sans-serif'
    ctx.textAlign = 'center'
    for (const [index, { id, url }] of tiles.entries()) {
      const image = new Image()
      image.src = url
      await image.decode()
      const x = (index % columns) * tileWidth
      const y = Math.floor(index / columns) * tileHeight
      ctx.drawImage(image, x + 6, y + 4, 180, 320)
      ctx.fillStyle = '#FFFFFF'
      ctx.fillText(id, x + tileWidth / 2, y + 343)
    }
    return canvas.toDataURL('image/png').split(',')[1]
  },
}

const manifest = process.argv[2]
app.setPath('userData', dirname(manifest))
app.disableHardwareAcceleration()
app.whenReady().then(async () => {
  const { output, entries } = JSON.parse(await readFile(manifest, 'utf8'))
  const window = new BrowserWindow({ show: false,
    webPreferences: { sandbox: true, nodeIntegration: false, contextIsolation: true } })
  try {
    await window.loadURL('data:text/html,<meta charset=utf-8>')
    async function evaluate(method, argument) {
      const code = calls[method].toString().replace(`async ${method}`, 'async function')
      return window.webContents.executeJavaScript(`(${code})(${JSON.stringify(argument)})`)
    }
    for (const { id, frames } of entries) {
      const encoded = []
      let size
      for (let index = 1; index <= 6; index++) {
        const file = join(frames, `${String(index).padStart(2, '0')}.png`)
        const result = await evaluate('encodeFrame', imageData(await readFile(file)))
        size = result
        encoded.push(Buffer.from(result.bytes))
      }
      await writeFile(join(output, `${id}.webp`), animation(size.width, size.height, encoded))
    }
    const tiles = await Promise.all(entries.map(async ({ id, still }) => ({ id, url: imageData(await readFile(join(output, still))) })))
    await writeFile(join(output, 'contact.png'), Buffer.from(await evaluate('contactSheet', tiles), 'base64'))
  } finally {
    window.destroy()
  }
}).then(() => app.exit(0), (error) => {
  console.error(error)
  app.exit(1)
})
