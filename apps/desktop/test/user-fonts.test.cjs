const assert = require('node:assert/strict')
const { createHash } = require('node:crypto')
const { copyFile, mkdtemp, readdir, readFile, rm, writeFile } = require('node:fs/promises')
const { tmpdir } = require('node:os')
const { join } = require('node:path')
const { test } = require('node:test')
const { createUserFonts } = require('../src/main/engine/render/user-fonts.ts')
const { renderFrames } = require('../src/main/engine/render/frame-worker.ts')

const sourceFont = join(__dirname, '../../../packages/scenes/_fonts/pretendard/Pretendard-Bold.otf')
const coverage = { scenes: [{ id: 'title.word-pop', options: { properties: { text: { default: '한글' } } } }] }
const sha = (bytes) => createHash('sha256').update(bytes).digest('hex')

test('로컬 글꼴은 확인된 파일만 원래 이름을 기억하고 해시를 써서 저장한다', async (t) => {
  const directory = await mkdtemp(join(tmpdir(), 'shortcut-user-fonts-'))
  t.after(() => rm(directory, { recursive: true, force: true }))
  const source = join(directory, '내 글꼴.otf')
  await copyFile(sourceFont, source)
  const font = await readFile(source)
  const invalid = join(directory, '글꼴 아님.ttf')
  await writeFile(invalid, '이 파일에는 글꼴이 없습니다.')
  const plan = { items: [{ sceneId: 'title.word-pop', params: { text: '한글' } }] }
  const installed = await createUserFonts(directory, coverage, async () => true)
  assert.equal((await installed.install('giants', invalid)).error, 'invalid')
  assert.deepEqual(await installed.install('giants', source), {
    state: { files: { giants: '내 글꼴.otf' }, key: 'giants:' + sha(font) },
  })
  assert.deepEqual((await readdir(join(directory, 'user-fonts'))).sort(), ['fonts.json', 'giants-' + sha(font) + '.otf'])
  const reopened = await createUserFonts(directory, coverage, async () => true)
  assert.equal(reopened.state().files.giants, '내 글꼴.otf')
  assert.deepEqual((await reopened.snapshot(plan)).fonts, [{ id: 'giants', hash: sha(font), base64: font.toString('base64') }])
  assert.deepEqual((await reopened.snapshot({ items: [] })).fonts, [])
  assert.deepEqual(await reopened.remove('giants'), { state: { files: {}, key: '' } })
  assert.deepEqual(await readdir(join(directory, 'user-fonts')), ['fonts.json'])
})

test('장면에서 쓰는 글자가 빠진 파일도 파일 내용은 읽히지만 설치는 거부한다', async (t) => {
  const directory = await mkdtemp(join(tmpdir(), 'shortcut-font-glyphs-'))
  t.after(() => rm(directory, { recursive: true, force: true }))
  const catalog = { scenes: [{ id: 'title.word-pop', options: { properties: { text: { default: '한글 𠮷' } } } }] }
  const fonts = await createUserFonts(directory, catalog, async () => true)
  assert.deepEqual(await fonts.install('giants', sourceFont), { error: 'missing', missing: ['𠮷'], state: { files: {}, key: '' } })
})

test('설치한 글꼴은 해당 장면의 픽셀을 바꾸고 같은 파일은 같은 픽셀을 그린다', { timeout: 30_000 }, async (t) => {
  const directory = await mkdtemp(join(tmpdir(), 'shortcut-font-pixels-'))
  t.after(() => rm(directory, { recursive: true, force: true }))
  const fonts = await createUserFonts(directory, coverage, async () => true)
  const plan = { seed: 0, output: { width: 270, height: 480 }, items: [
    { id: 'words', sceneId: 'title.word-pop', layer: 'front', start: 0, end: 2, params: { text: '한글' } },
  ] }
  const alternate = join(__dirname, '../../../packages/scenes/_fonts/black-han-sans/BlackHanSans-Regular.ttf')
  const ctx = { jobDir: directory, signal: t.signal, warn: (warnings) => assert.deepEqual(warnings, []), trackChild: () => () => {} }
  async function pixels() {
    const { fonts: userFonts } = await fonts.snapshot(plan)
    let hash
    await renderFrames({ executable: require('electron'), appPath: join(__dirname, '..') }, ctx, { plan: { ...plan, userFonts } },
      { count: 1, fps: 15, start: 1 }, ({ rgba }) => { hash = sha(rgba) })
    return hash
  }
  const original = await pixels()
  assert.equal((await fonts.install('giants', alternate)).error, undefined)
  const replaced = await pixels()
  assert.notEqual(replaced, original)
  assert.equal(await pixels(), replaced)
  await fonts.remove('giants')
  assert.equal(await pixels(), original)
})
