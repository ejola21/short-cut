const { execFileSync } = require('node:child_process')
const { readdirSync, statSync, mkdtempSync, rmSync } = require('node:fs')
const { tmpdir } = require('node:os')
const { basename, join, resolve } = require('node:path')

const run = (name, args) => execFileSync(name, args, { stdio: 'inherit' })
function files(directory) {
  return readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const path = join(directory, entry.name)
    return entry.isDirectory() ? files(path) : entry.isFile() ? [path] : []
  })
}
function macNative(app) {
  return files(join(app, 'Contents', 'Resources', 'native')).filter((name) =>
    /(?:^|\/)(?:ffmpeg|ffprobe|whisper-cli)$|\.dylib$/u.test(name))
}
function requireEnv(name) {
  const value = process.env[name]
  if (!value) throw new Error(`서명 환경 변수 ${name}이 필요합니다.`)
  return value
}
function signNative(app, identity) {
  const binaries = macNative(app)
  if (binaries.length < 3) throw new Error('앱의 네이티브 실행 파일이 빠졌습니다.')
  for (const path of binaries) run('codesign', ['--force', '--sign', identity, '--options', 'runtime', '--timestamp', path])
}
function verifyMac(app, stapled = false) {
  run('codesign', ['--verify', '--deep', '--strict', app])
  const binaries = macNative(app)
  if (binaries.length < 3) throw new Error('앱의 네이티브 실행 파일이 빠졌습니다.')
  for (const path of binaries) run('codesign', ['--verify', '--strict', path])
  if (stapled) {
    run('spctl', ['--assess', '--type', 'execute', app])
    run('xcrun', ['stapler', 'validate', app])
  }
  console.log(`앱과 네이티브 파일 ${binaries.length}개 서명 확인`)
}
function notarize(app) {
  const profile = requireEnv('SHORTCUT_NOTARY_PROFILE')
  verifyMac(app)
  const directory = mkdtempSync(join(tmpdir(), 'shortcut-notary-'))
  try {
    const archive = join(directory, 'application.zip')
    run('ditto', ['-c', '-k', '--keepParent', app, archive])
    run('xcrun', ['notarytool', 'submit', archive, '--keychain-profile', profile, '--wait'])
    run('xcrun', ['stapler', 'staple', app])
    verifyMac(app, true)
  } finally { rmSync(directory, { recursive: true, force: true }) }
}
function verifyWindows(path) {
  const candidates = statSync(path).isDirectory() ? files(path) : [path]
  const binaries = candidates.filter((file) => /\.(exe|dll)$/iu.test(file))
  if (!binaries.length) throw new Error('검사할 EXE 또는 DLL이 없습니다.')
  const signtool = process.env.SHORTCUT_SIGNTOOL ?? 'signtool.exe'
  for (const binary of binaries) run(signtool, ['verify', '/pa', '/all', '/v', binary])
  console.log(`윈도우 바이너리 ${binaries.length}개 서명 확인`)
}

if (require.main === module) {
  try {
    const [mode, ...targetArgs] = process.argv.slice(2)
    if (mode !== 'verify' || !targetArgs.some((path) => !path.startsWith('--'))) {
      throw new Error('사용법 node tools/release/sign.cjs verify <설치 앱이나 설치 파일 경로> [--stapled]')
    }
    for (const target of targetArgs.filter((path) => !path.startsWith('--')).map((path) => resolve(path))) {
      if (process.platform === 'darwin' && basename(target).endsWith('.app')) verifyMac(target, targetArgs.includes('--stapled'))
      else if (process.platform === 'win32') verifyWindows(target)
      else throw new Error('대상 운영체제의 서명 도구에서 검사해 주세요.')
    }
  } catch (error) { console.error(error.message); process.exitCode = 1 }
}
module.exports = { requireEnv, signNative, verifyMac, notarize, verifyWindows }
