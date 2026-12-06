const { join } = require('node:path')
const { existsSync, createReadStream, readFileSync } = require('node:fs')
const { createHash } = require('node:crypto')
const { requireEnv, signNative, verifyMac, notarize, verifyWindows } = require('../../tools/release/sign.cjs')
const { feedUrl } = require('../../tools/release/updates.cjs')
const production = process.env.SHORTCUT_RELEASE_SIGN === '1'
const updateUrl = feedUrl(process.env.SHORTCUT_UPDATE_URL, production)
const macIdentity = production && process.platform === 'darwin' ? requireEnv('SHORTCUT_MAC_IDENTITY') : '-'
const { Arch } = require('electron-builder')

module.exports = {
  appId: 'app.shortcut.desktop',
  productName: 'short-cut',
  directories: { output: process.env.SHORTCUT_PACKAGE_OUTPUT ?? '../../release' },
  artifactName: '${productName}-${version}-${arch}.${ext}',
  files: ['out/**/*', 'package.json', 'downloads.json'],
  asar: true,
  npmRebuild: false,
  electronUpdaterCompatibility: '>= 2.16',
  ...(updateUrl && { publish: { provider: 'generic', url: updateUrl, useMultipleRangeRequest: false } }),
  ...(process.env.SHORTCUT_BUILD_VERSION && !production && { extraMetadata: { version: process.env.SHORTCUT_BUILD_VERSION } }),
  extraResources: [
    { from: '../../native/' + process.platform + '-${arch}', to: 'native/' + process.platform + '-${arch}', filter: ['**/*', '!**/*.bin'] },
    { from: '../../native/vision', to: 'native/vision' },
    { from: '../../native/models', to: 'native/models', filter: ['face.tflite', 'selfie.tflite'] },
    { from: '../../native/manifest.json', to: 'native/manifest.json' },
    { from: '../../packages/scenes/dist', to: 'scenes' },
    { from: '../../packages/sounds', to: 'sounds', filter: ['*.wav', 'sources.json'] },
  ],
  mac: {
    target: [{ target: 'dmg', arch: 'arm64' }, { target: 'zip', arch: 'arm64' }],
    category: 'public.app-category.video', identity: macIdentity, hardenedRuntime: production, notarize: false,
    ...(production && { entitlements: 'entitlements.release.plist', entitlementsInherit: 'entitlements.release.plist' }),
    minimumSystemVersion: '12.0',
  },
  win: {
    target: [{ target: 'nsis', arch: 'x64' }], verifyUpdateCodeSignature: true, signExecutable: production,
    ...(production && process.platform === 'win32' && {
      signExts: ['.exe', '.dll'],
      azureSignOptions: {
        endpoint: requireEnv('SHORTCUT_AZURE_ENDPOINT'), codeSigningAccountName: requireEnv('SHORTCUT_AZURE_ACCOUNT'),
        certificateProfileName: requireEnv('SHORTCUT_AZURE_PROFILE'), publisherName: requireEnv('SHORTCUT_AZURE_PUBLISHER'),
      },
    }),
  },
  ...(production && { forceCodeSigning: true }),
  afterPack({ appOutDir, electronPlatformName }) {
    if (production && electronPlatformName === 'darwin') signNative(join(appOutDir, 'short-cut.app'), macIdentity)
  },
  afterSign({ appOutDir, electronPlatformName }) {
    if (electronPlatformName === 'darwin') {
      const app = join(appOutDir, 'short-cut.app')
      if (production) notarize(app)
      else verifyMac(app)
    } else if (production && electronPlatformName === 'win32') verifyWindows(appOutDir)
  },
  artifactBuildCompleted({ file }) {
    if (production && process.platform === 'win32' && file?.endsWith('.exe')) verifyWindows(file)
  },
  nsis: { include: 'installer.nsh', oneClick: true, perMachine: false, allowElevation: false, allowToChangeInstallationDirectory: false,
    installerLanguages: ['ko_KR'], deleteAppDataOnUninstall: false },
  async beforePack({ electronPlatformName, arch }) {
    if (electronPlatformName !== process.platform) throw new Error('대상 운영체제에서 네이티브 도구를 빌드하고 패키징해 주세요.')
    const directory = join(__dirname, '../../native', `${electronPlatformName}-${Arch[arch]}`)
    const extension = electronPlatformName === 'win32' ? '.exe' : ''
    const native = join(__dirname, '../../native')
    const manifest = JSON.parse(readFileSync(join(native, 'manifest.json'), 'utf8'))
    async function verifyHash(file, expected) {
      if (!expected || !existsSync(file)) throw new Error(`대상 설치 자원 또는 해시가 없습니다. ${file}`)
      const hash = createHash('sha256')
      for await (const block of createReadStream(file)) hash.update(block)
      if (hash.digest('hex') !== expected) throw new Error(`대상 설치 자원의 해시가 매니페스트와 다릅니다. ${file}`)
    }
    const tools = manifest[`${electronPlatformName}-${Arch[arch]}`]
    await Promise.all([
      ...['ffmpeg', 'ffprobe', 'whisper-cli'].map((binary) => verifyHash(join(directory, binary + extension), tools?.[binary]?.sha256)),
      ...['face.tflite', 'selfie.tflite'].map((model) => verifyHash(join(native, 'models', model), manifest.models?.[model]?.sha256)),
    ])
    for (const resource of ['../../native/manifest.json', '../../native/models/face.tflite', '../../native/models/selfie.tflite',
      '../../native/vision/wasm', '../../packages/scenes/dist/_previews/contact.png', '../../packages/sounds/sources.json']) {
      if (!existsSync(join(__dirname, resource))) throw new Error(`설치 묶음에 필요한 자원이 없습니다. ${resource}`)
    }
  },
}
