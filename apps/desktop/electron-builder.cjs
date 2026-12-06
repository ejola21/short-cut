const { join } = require('node:path')
const { existsSync } = require('node:fs')
const { Arch } = require('electron-builder')

module.exports = {
  appId: 'app.shortcut.desktop',
  productName: 'short-cut',
  directories: { output: '../../release' },
  artifactName: '${productName}-${version}-${arch}.${ext}',
  files: ['out/**/*', 'package.json', 'downloads.json'],
  asar: true,
  npmRebuild: false,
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
    category: 'public.app-category.video', identity: '-', hardenedRuntime: false, notarize: false,
    minimumSystemVersion: '12.0',
  },
  win: { target: [{ target: 'nsis', arch: 'x64' }], verifyUpdateCodeSignature: true },
  nsis: { include: 'installer.nsh', oneClick: true, perMachine: false, allowElevation: false, allowToChangeInstallationDirectory: false,
    installerLanguages: ['ko_KR'], deleteAppDataOnUninstall: false },
  beforePack({ electronPlatformName, arch }) {
    if (electronPlatformName !== process.platform) throw new Error('대상 운영체제에서 네이티브 도구를 빌드하고 패키징해 주세요.')
    const directory = join(__dirname, '../../native', `${electronPlatformName}-${Arch[arch]}`)
    const extension = electronPlatformName === 'win32' ? '.exe' : ''
    for (const binary of ['ffmpeg', 'ffprobe', 'whisper-cli']) {
      if (!existsSync(join(directory, binary + extension))) throw new Error(`대상 네이티브 도구가 없습니다. ${binary}`)
    }
    for (const resource of ['../../native/manifest.json', '../../native/models/face.tflite', '../../native/models/selfie.tflite',
      '../../native/vision/wasm', '../../packages/scenes/dist/_previews/contact.png', '../../packages/sounds/sources.json']) {
      if (!existsSync(join(__dirname, resource))) throw new Error(`설치 묶음에 필요한 자원이 없습니다. ${resource}`)
    }
  },
}
