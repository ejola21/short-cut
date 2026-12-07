const assert = require('node:assert/strict')
const { execFile } = require('node:child_process')
const { createHash } = require('node:crypto')
const { mkdir, mkdtemp, stat, writeFile } = require('node:fs/promises')
const { tmpdir } = require('node:os')
const { join, resolve } = require('node:path')
const { setTimeout: delay } = require('node:timers/promises')
const { performance } = require('node:perf_hooks')
const { createRequire } = require('node:module')
const { promisify } = require('node:util')
const { mirror } = require('./mirror.cjs')
const exec = promisify(execFile)
const root = resolve(__dirname, '../..')
const load = createRequire(join(root, 'apps/desktop/package.json'))
const { _electron } = load('playwright')
const { version } = load('./package.json')

async function install(dmg, work) {
  const mount = join(work, 'mount'), installed = join(work, 'installed', 'short-cut.app')
  await mkdir(mount)
  await mkdir(join(work, 'installed'))
  await exec('hdiutil', ['attach', dmg, '-readonly', '-nobrowse', '-mountpoint', mount])
  try { await exec('ditto', [join(mount, 'short-cut.app'), installed]) }
  finally { await exec('hdiutil', ['detach', mount]) }
  return installed
}

async function launchInstalled(installed, work, url, unicode) {
  const home = join(work, unicode ? '한글 사용자' : 'ascii-user')
  const profile = join(home, 'Library', 'Application Support', 'short-cut')
  await mkdir(profile, { recursive: true })
  return _electron.launch({ executablePath: join(installed, 'Contents/MacOS/short-cut'),
    args: ['--user-data-dir=' + profile, '--model-mirror=' + url], env: {
      ...process.env, HOME: home, XDG_CONFIG_HOME: join(home, 'config'), XDG_CACHE_HOME: join(home, 'cache'),
    }, timeout: 45_000 })
}

// Send a keyboard action once the control is visible and enabled.
async function activate(locator) {
  const enabled = locator.and(locator.page().locator(':not(:disabled):not([aria-disabled="true"])'))
  await enabled.waitFor({ state: 'visible' })
  await enabled.press('Enter')
}

async function cleanRun(installed, work, url, unicode = false, checkUse) {
  const app = await launchInstalled(installed, work, url, unicode)
  const page = await app.firstWindow()
  page.setDefaultTimeout(180_000)
  const call = (method, path, body) => page.evaluate(({ method, path, body }) => window.shortcut.api.request(method, path, body), { method, path, body })
  const actual = await app.evaluate(({ app }) => ({
    profile: app.getPath('userData'), home: process.getBuiltinModule('node:os').homedir(),
  }))
  const fallback = createHash('sha256').update(actual.home).update('\0').update(actual.profile).digest('hex').slice(0, 24)
  const storage = unicode ? join('/Users/Shared/ShortCut', fallback) : actual.profile
  if (unicode) assert.match(actual.profile, /한글 사용자/u)
  try {
    await page.getByRole('heading', { name: '처음 사용을 준비해요' }).waitFor()
    assert.equal((await call('GET', '/v1/setup')).body.phase, 'missing')
    const started = performance.now()
    await page.getByRole('button', { name: '받아쓰기 준비 시작' }).click()
    async function waitForPhase(allowed) {
      const until = performance.now() + 180_000
      while (performance.now() < until) {
        const { body } = await call('GET', '/v1/setup')
        if (allowed.includes(body.phase)) return body
        await delay(150)
      }
      throw new Error('첫 실행 점검 시간이 초과되었습니다.')
    }
    await waitForPhase(['checking', 'ready', 'failed'])
    const downloadMs = Math.round(performance.now() - started)
    const body = await waitForPhase(['ready', 'failed'])
    assert.equal(body.phase, 'ready', JSON.stringify(body))
    assert.equal(body.bytes, 1533763059)
    assert.equal((await stat(join(storage, 'models', 'ggml-medium.bin'))).size, body.bytes)
    const health = (await call('GET', '/v1/health')).body
    assert.equal(health.runtime.models.whisperMedium, 'ready')
    await page.getByRole('heading', { name: '무엇을 만들까요?' }).waitFor()
    const summary = { unicode, downloadAndHashMs: downloadMs, readyMs: Math.round(performance.now() - started),
      ...body.checks, storage, modelBytes: body.bytes, version: health.engineVersion, tools: health.runtime.tools }
    console.log(JSON.stringify(summary))
    if (checkUse) return { ...summary, ...await checkUse(app, page, call, work, storage) }
    return summary
  } finally { await app.close() }
}

async function main() {
  const dmg = resolve(process.argv[2] ?? join(root, `release/short-cut-${version}-arm64.dmg`))
  const models = process.argv[3]
  assert.ok(models, '모델 파일이 들어 있는 로컬 미러 폴더를 지정해 주세요.')
  const base = await mkdtemp(join(tmpdir(), 'shortcut-e8-first-'))
  console.log(JSON.stringify({ work: base }))
  const installed = await install(dmg, base)
  const { server, url } = await mirror(models)
  try {
    const summary = await cleanRun(installed, base, url)
    await writeFile(join(base, 'first-run.json'), JSON.stringify(summary, null, 2))
  } finally { await new Promise((done) => server.close(done)) }
}
if (require.main === module) main().catch((error) => { console.error(error.name, error.message); process.exitCode = 1 })
module.exports = { install, cleanRun, launchInstalled, activate, root }
