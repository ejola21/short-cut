const { execFileSync } = require('node:child_process')
const { createRequire } = require('node:module')
const { join, resolve } = require('node:path')
const { feedUrl, rollout } = require('./updates.cjs')
const desktop = resolve(__dirname, '../../apps/desktop')
const load = createRequire(join(desktop, 'package.json'))
const production = process.env.SHORTCUT_RELEASE_SIGN === '1'
const updateUrl = feedUrl(process.env.SHORTCUT_UPDATE_URL, production)
try {
  execFileSync(process.execPath, [join(__dirname, 'notices.cjs')], { stdio: 'inherit', cwd: desktop })
  execFileSync(process.execPath, [load.resolve('electron-builder/cli.js'), '--config', 'electron-builder.cjs', ...process.argv.slice(2), '--publish', 'never'],
    { cwd: desktop, stdio: 'inherit' })
  if (updateUrl) {
    const directory = resolve(desktop, process.env.SHORTCUT_PACKAGE_OUTPUT ?? '../../release')
    const files = rollout(directory, Number(process.env.SHORTCUT_ROLLOUT_PERCENTAGE ?? (production ? 10 : 100)))
    if (!files.length) throw new Error('업데이트 정보 파일을 만들지 못했습니다.')
    console.log(files.join(', '))
  }
} catch (error) { console.error(error.message); process.exitCode = 1 }
