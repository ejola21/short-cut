import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { cp, mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import test from 'node:test'

test('모든 장면의 견본 계획은 기본값이 있는 옵션을 명시한다', async () => {
  const catalog = JSON.parse(await readFile(new URL('../dist/catalog.json', import.meta.url), 'utf8'))
  const scenes = new Map(catalog.scenes.map(scene => [scene.id, scene]))
  for (const scene of catalog.scenes) {
    for (const item of scene.sample?.items ?? []) {
      const target = scenes.get(item.sceneId)
      assert.ok(target, `${scene.id}/${item.id}: ${item.sceneId}`)
      for (const [key, option] of Object.entries(target.options.properties ?? {})) {
        if (!Object.hasOwn(option, 'default')) continue
        assert.ok(Object.hasOwn(item.params, key), `${scene.id}/${item.id}: 옵션 ${key} 누락`)
      }
    }
  }
})

test('장면과 중첩 공용 도구의 JSON 모듈 가져오기는 빌드를 실패시킨다', async (t) => {
  const root = await mkdtemp(join(tmpdir(), 'short-cut-json-import-'))
  t.after(() => rm(root, { recursive: true, force: true }))
  const scene = join(root, 'fx', 'title-basic')
  await cp(new URL('../fx/title-basic/', import.meta.url), scene, { recursive: true })
  const entry = join(scene, 'scene.js')
  const original = await readFile(entry, 'utf8')
  const build = () => spawnSync(process.execPath, [join(import.meta.dirname, '../build.mjs'), root], { encoding: 'utf8' })
  const imports = [
    "import data from './data.json' with { type: 'json' };",
    'import "./data.json";',
    "import { value }\n from './data.json';",
    "export { default as data } from './data.json';",
    "export * from './data.json';",
    "const data = import('./data.json', { with: { type: 'json' } });",
    'const data = import(`./data.json`);',
  ]
  for (const source of imports) {
    await writeFile(entry, `${source}\n${original}`)
    const result = build()
    assert.notEqual(result.status, 0, source)
    assert.match(result.stderr, /JSON 모듈을 불러올 수 없습니다.*fx.title-basic\/scene.js/)
  }
  await writeFile(entry, original)
  for (const directory of [join(scene, 'helpers'), join(root, '_kit', 'nested')]) {
    await mkdir(directory, { recursive: true })
    const file = join(directory, 'data.mjs')
    await writeFile(file, imports[0])
    const result = build()
    assert.notEqual(result.status, 0)
    assert.match(result.stderr, /JSON 모듈을 불러올 수 없습니다.*data.mjs/)
    await rm(file)
  }
})

test('가짜 장면의 금지 API와 CSS는 카탈로그 빌드를 실패시킨다', async (t) => {
  const root = await mkdtemp(join(tmpdir(), 'short-cut-scenes-'))
  t.after(() => rm(root, { recursive: true, force: true }))
  const scene = join(root, 'fx', 'title-basic')
  await cp(new URL('../fx/title-basic/', import.meta.url), scene, { recursive: true })
  const results = ['Date.now()', 'performance.now()', 'Math["random"]()', 'setTimeout(() => {}, 1)',
    'setInterval(() => {}, 1)', 'requestAnimationFrame(() => {})', 'fetch("/local")', 'new XMLHttpRequest()',
    'import("https://example.test/scene.js")']
  function build() {
    return spawnSync(process.execPath, [join(import.meta.dirname, '../build.mjs'), root], { encoding: 'utf8' })
  }
  assert.equal(build().status, 0)
  for (const call of results) {
    await writeFile(join(scene, 'scene.js'), `export function create() { ${call} }`)
    const result = build()
    assert.notEqual(result.status, 0, call)
    assert.match(result.stderr, /금지 API/)
  }
  await writeFile(join(scene, 'scene.js'), 'export function create() {}')
  for (const css of ['strong { animation: move 2s; }', 'strong { transition-property: top; }']) {
    await writeFile(join(scene, 'scene.css'), css)
    const result = build()
    assert.notEqual(result.status, 0, css)
    assert.match(result.stderr, /금지 CSS/)
  }
})

test('지원 목록에 없는 색 보정 필터는 빌드를 실패시킨다', async (t) => {
  const root = await mkdtemp(join(tmpdir(), 'short-cut-grade-'))
  t.after(() => rm(root, { recursive: true, force: true }))
  const scene = join(root, 'grade', 'warm')
  await cp(new URL('../grade/warm/', import.meta.url), scene, { recursive: true })
  const manifestPath = join(scene, 'scene.json')
  const manifest = JSON.parse(await readFile(manifestPath, 'utf8'))
  manifest.filterNames = ['not_available']
  await writeFile(manifestPath, JSON.stringify(manifest))
  await writeFile(join(scene, 'grade.js'), "export function filters() { return [{ name: 'not_available', args: {} }] }")
  const result = spawnSync(process.execPath, [join(import.meta.dirname, '../build.mjs'), root], { encoding: 'utf8' })
  assert.notEqual(result.status, 0)
  assert.match(result.stderr, /not_available/)
})

test('장면 빌드는 직접 쓴 기호와 유니코드 이스케이프를 막고 SVG 그림은 받는다', async (t) => {
  const root = await mkdtemp(join(tmpdir(), 'short-cut-glyphs-'))
  t.after(() => rm(root, { recursive: true, force: true }))
  const scene = join(root, 'fx', 'title-basic')
  await cp(new URL('../fx/title-basic/', import.meta.url), scene, { recursive: true })
  const build = () => spawnSync(process.execPath, [join(import.meta.dirname, '../build.mjs'), root], { encoding: 'utf8' })
  for (const glyph of ['☞', '\\u{1f449}', '&#128073;', '&rarr;']) {
    await writeFile(join(scene, 'scene.js'), `export function create(root) { root.innerHTML = '${glyph}' }`)
    const result = build()
    assert.notEqual(result.status, 0, glyph)
    assert.match(result.stderr, /동봉 글꼴 범위 밖/)
  }
  const css = join(scene, 'scene.css')
  await writeFile(join(scene, 'scene.js'), 'export function create(root) { root.innerHTML = \'한글 ABC 12… <svg><path d="M1 1L5 5"/></svg>\' }')
  await writeFile(css, String.raw`span::before { content: "\261e"; }`)
  assert.match(build().stderr, /동봉 글꼴 범위 밖/)
  await writeFile(css, '')
  assert.equal(build().status, 0)
})
