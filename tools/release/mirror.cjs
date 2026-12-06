const { createServer } = require('node:http')
const { createReadStream } = require('node:fs')
const { stat } = require('node:fs/promises')
const { resolve, join } = require('node:path')

async function mirror(modelDirectory) {
  const directory = resolve(modelDirectory)
  const server = createServer(async (req, res) => {
    const pathname = req.url?.split('?')[0]
    if (!['/ggml-medium.bin', '/ggml-small.bin'].includes(pathname) || !['GET', 'HEAD'].includes(req.method)) {
      res.writeHead(404).end()
      return
    }
    const path = join(directory, pathname.slice(1))
    try {
      const { size } = await stat(path)
      const text = req.headers.range
      const range = /^bytes=(\d+)-$/u.exec(text ?? '')
      if (text && (!range || Number(range[1]) >= size)) {
        res.writeHead(416, { 'Content-Range': `bytes */${size}` }).end()
        return
      }
      const start = range ? Number(range[1]) : 0
      res.writeHead(range ? 206 : 200, {
        'Content-Type': 'application/octet-stream', 'Content-Length': size - start, 'Accept-Ranges': 'bytes',
        ...(range && { 'Content-Range': `bytes ${start}-${size - 1}/${size}` }),
      })
      if (req.method === 'HEAD') { res.end(); return }
      const stream = createReadStream(path, { start })
      res.on('close', () => stream.destroy())
      stream.on('error', () => res.destroy())
      stream.pipe(res)
    } catch { res.writeHead(404).end() }
  })
  await new Promise((done) => server.listen(0, '127.0.0.1', done))
  return { server, url: `http://127.0.0.1:${server.address().port}/` }
}

if (require.main === module) mirror(process.argv[2]).then(({ url }) => console.log(url))
module.exports = { mirror }
