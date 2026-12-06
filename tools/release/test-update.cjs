const assert = require('node:assert/strict')
const { createServer } = require('node:http')
const { execFileSync, spawn } = require('node:child_process')
const { createReadStream } = require('node:fs')
const { mkdir, mkdtemp, readFile, stat, writeFile } = require('node:fs/promises')
const { basename, join, resolve } = require('node:path')
const { tmpdir } = require('node:os')
const { createRequire } = process.getBuiltinModule('node:module')
const { setTimeout: delay } = require('node:timers/promises')
const root = resolve(__dirname, '../..')
const { _electron } = createRequire(join(root, 'apps/desktop/package.json'))('playwright')
const { rollout } = require('./updates.cjs')

function run(command, args, env = process.env) {
  return new Promise((done, reject) => {
    const proc = spawn(command, args, { cwd: root, env, stdio: 'inherit' })
    proc.once('error', reject)
    proc.once('exit', (code) => code === 0 ? done() : reject(new Error(`명령이 실패했습니다. ${command} ${code}`)))
  })
}
async function main() {
  assert.equal(process.platform, 'darwin')
  const reuse = process.argv[2]
  const work = reuse ? resolve(reuse) : await mkdtemp(join(tmpdir(), 'shortcut-update-'))
  const feed = join(work, 'feed'), oldOut = join(work, 'old')
  const home = await mkdtemp(join(work, 'user-')), profile = join(home, 'profile')
  await Promise.all([mkdir(feed, { recursive: true }), mkdir(oldOut, { recursive: true }), mkdir(profile)])
  const previousConfig = reuse && await readFile(join(oldOut, 'mac-arm64/short-cut.app/Contents/Resources/app-update.yml'), 'utf8')
  const port = previousConfig ? Number(/http:\/\/127\.0\.0\.1:(\d+)/u.exec(previousConfig)?.[1]) : 0
  assert.ok(Number.isInteger(port))
  console.log(JSON.stringify({ work }))
  const seen = []
  const server = createServer(async (req, res) => {
    const name = new URL(req.url, 'http://127.0.0.1').pathname.slice(1)
    if (!/^(latest-mac\.yml|short-cut-[\w.-]+\.zip(?:\.blockmap)?)$/u.test(name)) { res.writeHead(404).end(); return }
    const file = join(feed, basename(name))
    try {
      const { size } = await stat(file)
      const match = /^bytes=(\d+)-(\d*)$/u.exec(req.headers.range ?? '')
      const start = Number(match?.[1] ?? 0), end = match?.[2] ? Number(match[2]) : size - 1
      if (start > end || end >= size) { res.writeHead(416).end(); return }
      seen.push(name)
      res.writeHead(match ? 206 : 200, { 'Content-Length': end - start + 1,
        'Accept-Ranges': 'bytes', ...(match && { 'Content-Range': `bytes ${start}-${end}/${size}` }) })
      if (req.method === 'HEAD') { res.end(); return }
      const stream = createReadStream(file, { start, end })
      res.once('close', () => stream.destroy())
      stream.once('error', () => res.destroy())
      stream.pipe(res)
    } catch { res.writeHead(404).end() }
  })
  await new Promise((done) => server.listen(port, '127.0.0.1', done))
  const updateUrl = `http://127.0.0.1:${server.address().port}/`
  let electron
  try {
    const env = { ...process.env, CSC_IDENTITY_AUTO_DISCOVERY: 'false', SHORTCUT_UPDATE_URL: updateUrl }
    const args = ['--filter', '@short-cut/desktop', 'package:local', '--mac', 'zip', '--arm64']
    if (!reuse) {
      await run('pnpm', args, { ...env, SHORTCUT_PACKAGE_OUTPUT: oldOut, SHORTCUT_BUILD_VERSION: '0.1.0' })
      await run('pnpm', args, { ...env, SHORTCUT_PACKAGE_OUTPUT: feed, SHORTCUT_BUILD_VERSION: '0.1.1', SHORTCUT_ROLLOUT_PERCENTAGE: '0' })
    } else rollout(feed, 0)
    const manifest = join(feed, 'latest-mac.yml')
    assert.match(await readFile(manifest, 'utf8'), /^version: 0\.1\.1$/mu)
    assert.match(await readFile(manifest, 'utf8'), /^stagingPercentage: 0$/mu)
    const install = join(home, 'short-cut.app')
    await run('ditto', [join(oldOut, 'mac-arm64', 'short-cut.app'), install])
    electron = await _electron.launch({ executablePath: join(install, 'Contents', 'MacOS', 'short-cut'),
      args: ['--user-data-dir=' + profile], env: { ...process.env, HOME: home }, timeout: 45_000 })
    const page = await electron.firstWindow()
    const api = (method, path, body) => page.evaluate(({ method, path, body }) =>
      window.shortcut.api.request(method, path, body), { method, path, body })
    async function waitFor(phases) {
      const end = Date.now() + 90_000
      while (Date.now() < end) {
        const state = (await api('GET', '/v1/update')).body
        if (phases.includes(state.phase)) return state
        await delay(250)
      }
      throw new Error('업데이트 응답 제한 시간을 넘었습니다.')
    }
    const older = (await api('GET', '/v1/health')).body.engineVersion
    assert.equal(older, '0.1.0')
    await waitFor(['current'])
    assert.ok(!seen.some((path) => path.endsWith('.zip')))
    rollout(feed, 100)
    await api('POST', '/v1/update', { action: 'check' })
    const state = await waitFor(['ready', 'failed'])
    assert.equal(state.version, '0.1.1')
    assert.ok(seen.some((path) => path.endsWith('0.1.1-arm64.zip')))
    const separate = (await api('GET', '/v1/setup')).body.phase === 'missing'
    let applied = false, installState = state.phase, code = state.code, installerError
    if (state.phase === 'ready') {
      await electron.evaluate(({ app }) => {
        const { createRequire } = process.getBuiltinModule('node:module')
        const { join } = process.getBuiltinModule('node:path')
        const updater = createRequire(join(app.getAppPath(), 'package.json'))('electron-updater').autoUpdater
        updater.autoRunAppAfterInstall = false
        updater.on('error', (error) => { globalThis.shortcutUpdateTestError = { message: error.message, code: error.code, domain: error.domain } })
      })
      const exited = new Promise((done) => electron.once('close', () => done({ phase: 'closed' })))
      await api('POST', '/v1/update', { action: 'install' }).catch(() => undefined)
      const terminal = await Promise.race([exited, waitFor(['failed']).catch(() => ({ phase: 'closed' }))])
      installState = terminal.phase
      code = terminal.code
      if (terminal.phase === 'failed') {
        installerError = await electron.evaluate(() => globalThis.shortcutUpdateTestError)
        if (installerError?.message) installerError.message = installerError.message.replace(/file:\/\/\S+/gu, '<설치 파일>')
      }
      const until = Date.now() + 10_000
      if (terminal.phase === 'closed') {
        while (Date.now() < until) {
          try {
            const version = execFileSync('/usr/libexec/PlistBuddy', ['-c', 'Print :CFBundleShortVersionString', join(install, 'Contents/Info.plist')],
              { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim()
            if (version === '0.1.1') { applied = true; break }
          } catch { /* 앱 경로를 바꾸는 중일 수 있다. */ }
          await delay(250)
        }
      }
    }
    const summary = { earlier: older, available: state.version, status: state.phase, installState, applied, code, installerError,
      downloadedArchive: seen.some((path) => path.endsWith('.zip')), manifest, requests: [...new Set(seen)], setupSeparate: separate }
    await writeFile(join(work, 'update-result.json'), JSON.stringify(summary, null, 2))
    console.log(JSON.stringify(summary))
  } finally {
    await electron?.close()
    server.closeAllConnections()
    await new Promise((done) => server.close(done))
  }
}
main().catch((error) => { console.error(error.name, error.message); process.exitCode = 1 })
