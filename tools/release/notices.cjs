const { readFileSync } = require('node:fs')
const { execFileSync } = require('node:child_process')
const { readFile, readdir, writeFile, mkdir, rename } = require('node:fs/promises')
const { join, resolve, dirname } = require('node:path')
const root = resolve(__dirname, '../..')
const read = async (file) => JSON.parse(await readFile(join(root, file), 'utf8'))
const escape = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c])
const sha = /^[a-f0-9]{64}$/u
const present = (value) => typeof value === 'string' && value.trim()
const lines = (values) => values.map(escape).join(' · ')

function documentNotices({ fonts, photos, sounds, importedSounds = {}, native, downloads, packages, reelycutLicense }) {
  const incomplete = (name) => { throw new Error(`설치 고지에 필요한 출처나 라이선스가 없습니다. ${name}`) }
  const blocks = []
  function entry(title, content, details) {
    blocks.push(`<section><h2>${escape(title)}</h2><p>${lines(content)}</p>${details ? `<pre>${escape(details)}</pre>` : ''}</section>`)
  }
  entry('dav1d', ['BSD-2-Clause', 'https://code.videolan.org/videolan/dav1d'],
    readFileSync(join(root, 'tools/native/licenses/dav1d-COPYING.txt'), 'utf8'))
  for (const [name, font] of Object.entries(fonts)) {
    if (![font.family, font.version, font.copyright, font.license?.id, font.license?.url, font.text].every(present)) incomplete(name)
    entry(font.family, [font.version, font.copyright, font.license.id, font.license.url], font.text)
    for (const file of (font.files ?? []).filter(({ source }) => source)) {
      if (![file.file, file.source, file.upstream].every(present) || !sha.test(file.sha256) ||
        (file.notice && !present(file.notice.text))) incomplete(file.file)
      entry(file.file, [font.license.id, file.source, file.upstream, file.sha256], file.notice?.text)
    }
  }
  if (!Object.keys(fonts).length || !Object.keys(sounds).length) incomplete('fonts/sounds')
  for (const [name, sound] of Object.entries(sounds)) {
    if (![sound.url, sound.license, sound.processing].every(present) || !sha.test(sound.originalSha256)) incomplete(name)
    entry(name, [sound.license, sound.url, sound.originalSha256], sound.processing)
  }
  const importedEntries = Object.entries(importedSounds).map(([id, { label, source, sha256, durationSec }]) => {
    if (![label, source].every(present) || !sha.test(sha256) || !Number.isFinite(durationSec) || durationSec <= 0) incomplete(id)
    return `<li>${lines([label, source, `${durationSec.toFixed(3)}초`, sha256])}</li>`
  })
  if (importedEntries.length) blocks.push(`<section><h2>효과음</h2><ul>${importedEntries.join('')}</ul></section>`)
  if (reelycutLicense) entry('claude-video-effects', ['Vibha Ramprakash', 'MIT', 'https://github.com/Vibha-Ramprakash/claude-video-effects'], reelycutLicense)
  if (!photos?.length) incomplete('사진')
  const photoEntries = photos.map(({ path, description, origin, reelycutId, sha256 }) => {
    if (![path, description, origin, reelycutId].every(present) || !sha.test(sha256)) incomplete(path)
    const number = { before: '보정 전', after: '보정 후' }[reelycutId] ?? reelycutId
    return `<li>${escape(description)} (릴리컷 ${escape(number)})<br>${escape(origin)}</li>`
  })
  blocks.push(`<section><h2>사진</h2><ul>${photoEntries.join('')}</ul></section>`)
  const platforms = Object.keys(native).filter((name) => /^(darwin|win32|linux)-/u.test(name))
  if (!platforms.length || !native.models?.['face.tflite'] || !native.models?.['selfie.tflite']) incomplete('native')
  for (const platform of platforms) {
    for (const name of ['ffmpeg', 'ffprobe', 'whisper-cli']) {
      const tool = native[platform][name]
      if (!tool || ![tool.version, tool.source].every(present) || !tool.flags?.length || !sha.test(tool.sha256)) incomplete(name)
      if (tool.flags.some((flag) => /^--enable-(?:gpl|nonfree|libx264|libx265)(?:\s|$)/u.test(flag))) incomplete(name)
      entry(`${name} (${platform})`, [tool.version, name.startsWith('ff') ? 'LGPL-2.1-or-later' : 'MIT', tool.source, tool.sha256], tool.flags.join(' '))
    }
  }
  for (const [name, model] of Object.entries(native.models)) {
    if (![model.version, model.source].every(present) || !sha.test(model.sha256)) incomplete(name)
    entry(name, [model.version, 'Apache-2.0 (MediaPipe)', model.source, model.sha256, ...(model.modelCard ? [model.modelCard] : [])])
  }
  if (!downloads.items?.some(({ required }) => required) || !packages.length) incomplete('downloads/npm')
  for (const item of downloads.items) {
    if (![item.id, item.url, item.license].every(present) || !sha.test(item.sha256)) incomplete(item.id)
    entry(item.id, [item.license, item.url, item.sha256])
  }
  for (const pkg of packages) {
    if (![pkg.name, pkg.version, pkg.license].every(present)) incomplete(pkg.name)
    entry(pkg.name, [pkg.version, pkg.license, pkg.source ?? ''], pkg.text)
  }
  return `<!doctype html><html lang="ko"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'"><title>사용한 글꼴·소리·사진 안내</title>
<style>body{max-width:72ch;margin:3rem auto;padding:0 1rem;font:16px/1.65 system-ui;color:#162333}section{border-top:1px solid #dde2e8}
pre{white-space:pre-wrap;overflow-wrap:anywhere}p{overflow-wrap:anywhere}</style></head><body><h1>사용한 글꼴·소리·사진 안내</h1>${blocks.join('')}</body></html>`
}

async function generate() {
  const [fonts, photos, sounds, native, downloads, importedSounds, reelycutLicense] = await Promise.all([
    read('packages/scenes/_fonts/sources.json'), read('packages/scenes/_media/sources.json'),
    read('packages/sounds/sources.json'), read('native/manifest.json'), read('apps/desktop/downloads.json'),
    read('packages/scenes/_sfx/reelycut/sources.json'),
    readFile(join(root, 'docs/legal/claude-video-effects-MIT.txt'), 'utf8'),
  ])
  for (const [name, font] of Object.entries(fonts)) {
    font.text = await readFile(join(root, 'packages/scenes/_fonts', name, 'OFL.txt'), 'utf8')
    for (const { notice } of font.files) {
      if (notice) notice.text = await readFile(join(root, 'packages/scenes/_fonts', name, notice.file), 'utf8')
    }
  }
  const [desktop] = JSON.parse(execFileSync('pnpm', ['--filter', '@short-cut/desktop', 'list', '--prod', '--depth', 'Infinity', '--json'],
    { cwd: root, encoding: 'utf8' }))
  const packages = new Map()
  async function walk(tree) {
    for (const dependency of Object.values({ ...tree.dependencies, ...tree.optionalDependencies })) {
      const pkg = JSON.parse(await readFile(join(dependency.path, 'package.json'), 'utf8'))
      const id = `${pkg.name}@${pkg.version}`
      if (packages.has(id)) continue
      const notices = (await readdir(dependency.path)).filter((name) => /^(license|licence|copying)(?:\.|$)/iu.test(name))
      const text = (await Promise.all(notices.map((file) => readFile(join(dependency.path, file), 'utf8')))).join('\n\n')
      packages.set(id, { ...pkg, text, source: dependency.resolved })
      await walk(dependency)
    }
  }
  await walk(desktop)
  packages.set('three', { name: 'three', version: '0.187.0', license: 'MIT',
    source: 'https://github.com/mrdoob/three.js/tree/r187',
    text: await readFile(join(root, 'packages/scenes/three/_kit/lib/LICENSE'), 'utf8') })
  const electronDir = join(root, 'apps/desktop/node_modules/electron')
  const electron = JSON.parse(await readFile(join(electronDir, 'package.json'), 'utf8'))
  packages.set('electron', { ...electron, text: await readFile(join(electronDir, 'LICENSE'), 'utf8'),
    source: 'https://github.com/electron/electron (Chromium의 구성 요소 고지는 동봉 LICENSES.chromium.html 참조)' })
  const output = join(root, 'apps/desktop/out/notices.html')
  await mkdir(dirname(output), { recursive: true })
  const temporary = output + '.' + process.pid + '.tmp'
  await writeFile(temporary, documentNotices({ fonts, photos, sounds, importedSounds, native, downloads, packages: [...packages.values()], reelycutLicense }))
  await rename(temporary, output)
}
if (require.main === module) generate().catch((error) => { console.error(error.message); process.exitCode = 1 })
module.exports = { documentNotices }
