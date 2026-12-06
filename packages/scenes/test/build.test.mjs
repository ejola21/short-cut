import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { cp, mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import test from 'node:test'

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
