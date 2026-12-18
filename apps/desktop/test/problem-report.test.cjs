const assert = require('node:assert/strict')
const { test } = require('node:test')
const { mkdtemp, readFile, rm, writeFile } = require('node:fs/promises')
const { tmpdir } = require('node:os')
const { join } = require('node:path')
const { crc32 } = require('node:zlib')
const { documentNotices } = require('../../../tools/release/notices.cjs')
const { problemReport } = require('../src/main/engine/install/problem-report.ts')

test('고지 생성은 출처와 라이선스가 없는 항목을 거절하고 HTML을 이스케이프한다', () => {
  const hash = 'a'.repeat(64), source = 'https://example.test/source'
  const tool = { version: '1', source, sha256: hash, flags: ['--disable-gpl'] }
  const entries = { fonts: { trial: { family: '시험 <글꼴>', version: '2', copyright: '제작자', text: 'OFL 조건', license: { id: 'OFL-1.1', url: source } } },
    photos: [{ path: 'photos/001.jpg', description: '시험 <사진>', origin: '사용자 생성', reelycutId: '001', sha256: hash }],
    sounds: { test: { url: source, license: 'own', originalSha256: hash, processing: '원본' } },
    importedSounds: { 'reelycut-pop': { label: '뽁', source: '릴리컷 0.2.7(권리자 허락)', sha256: hash, durationSec: 0.42 } },
    native: { 'darwin-arm64': { ffmpeg: tool, ffprobe: tool, 'whisper-cli': tool },
      models: { 'face.tflite': tool, 'selfie.tflite': tool } },
    downloads: { items: [{ id: 'model', url: source, sha256: hash, license: 'MIT', required: true }] },
    packages: [{ name: 'library', version: '1', license: 'MIT' }],
  }
  const html = documentNotices(entries)
  assert.match(html, /시험 &lt;글꼴&gt;/u)
  assert.match(html, /<h2>사진<\/h2>.*시험 &lt;사진&gt; \(릴리컷 001\).*사용자 생성/u)
  assert.throws(() => documentNotices({ ...entries, photos: [{ ...entries.photos[0], origin: '' }] }), /라이선스/u)
  assert.match(html, /dav1d/u)
  assert.match(html, /BSD-2-Clause/u)
  assert.match(html, /Redistribution and use in source and binary forms/u)
  assert.match(html, /EVEN IF ADVISED OF THE POSSIBILITY OF SUCH DAMAGE/u)
  assert.match(html, /LGPL-2.1-or-later/u)
  assert.match(html, /<h2>효과음<\/h2>.*뽁 · 릴리컷 0\.2\.7\(권리자 허락\) · 0\.420초/u)
  assert.throws(() => documentNotices({ ...entries, sounds: { missing: {} } }), /라이선스/u)
  assert.throws(() => documentNotices({ ...entries, packages: [{ name: 'missing', version: '1' }] }), /라이선스/u)
})

test('문제 보고 ZIP에는 허용한 사건만 남고, 대본·이름·경로·작업 번호가 없다', async (t) => {
  const directory = await mkdtemp(join(tmpdir(), 'shortcut-report-'))
  t.after(() => rm(directory, { recursive: true, force: true }))
  const at = '2026-12-07T12:00:00.000Z'
  await writeFile(join(directory, 'engine-20261207.jsonl'), [
    { at, level: 'error', event: 'native_ffmpeg_failed', jobId: 'sensitive-id', file: '/Users/private-user/private.mov', text: '비밀 대본' },
    { at, level: 'error', event: '출력 오류 private-user 비밀 대본' },
  ].map(JSON.stringify).join('\n'))
  const destination = join(directory, 'report.zip')
  await problemReport(directory, destination, '0.1.0')
  const zip = await readFile(destination)
  const entries = {}
  let pos = 0
  while (zip.readUInt32LE(pos) === 0x04034b50) {
    const size = zip.readUInt32LE(pos + 18), length = zip.readUInt16LE(pos + 26)
    const start = pos + 30 + length
    const file = zip.subarray(start, start + size)
    assert.equal(crc32(file), zip.readUInt32LE(pos + 14))
    entries[zip.toString('ascii', pos + 30, start)] = file.toString()
    pos = start + size
  }
  assert.deepEqual(Object.keys(entries), ['environment.json', 'engine.jsonl'])
  assert.deepEqual(JSON.parse(entries['engine.jsonl']), { at, level: 'error', event: 'native_ffmpeg_failed' })
  assert.doesNotMatch(zip.toString(), /private-user|private.mov|비밀 대본|sensitive-id/u)
})
