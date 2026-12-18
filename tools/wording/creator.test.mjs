import assert from 'node:assert/strict'
import { readFile, readdir } from 'node:fs/promises'
import test from 'node:test'
import { ko } from '../../apps/desktop/src/renderer/strings.ko.ts'
import { creatorCopy } from '../../packages/mcp-adapter/src/creator-copy.mjs'
import { lookNames } from '../../packages/scenes/_kit/theme.mjs'

const root = new URL('../../', import.meta.url)
const read = (path) => readFile(new URL(path, root), 'utf8')
const json = async (path) => JSON.parse(await read(path))
const forbidden = /작업\s*번호|계획|렌더|스키마|매니페스트|공급자|검증|\b(?:API|CLI|payload|job)\b/iu
const check = (copy, label) => assert.doesNotMatch(copy, forbidden, label)

function walk(value, label) {
  if (typeof value === 'function') {
    for (const args of [[0, 0], [2, 9]]) check(value(...args), label)
  } else if (typeof value === 'string') {
    if (label === 'ko.key' && value === 'API 키') return // 실제 AI 서비스에서 발급하는 이름.
    check(value, label)
  } else if (value && typeof value === 'object') {
    for (const [key, text] of Object.entries(value)) walk(text, `${label}.${key}`)
  }
}

test('앱에 표시하는 글, 오류 안내와 단계 이름은 쉬운 말을 쓴다', async () => {
  assert.match(await read('apps/desktop/src/renderer/strings.ko.ts'), /wording-allow:[^\n]*\n\s*key: 'API 키'/u)
  walk(ko, 'ko')
  for (const value of Object.values(ko.errors)) {
    assert.match(value, /[.!?]\s+.+[.!?]$/u)
  }
})

test('장면과 카드 만들기 예시는 제목과 짧은 설명을 함께 제공한다', async () => {
  const directory = 'packages/scenes/'
  const scenes = new URL(directory, root)
  for (const category of (await readdir(scenes)).filter((name) => /^[a-z]+$/u.test(name) && !['dist', 'test'].includes(name))) {
    for (const name of await readdir(new URL(category + '/', scenes), { withFileTypes: true })) {
      if (!name.isDirectory() || name.name.startsWith('_') || name.name === 'templates') continue
      const path = directory + category + '/' + name.name + '/scene.json'
      const { name: title, description, presets, category: sceneCategory, options } = await json(path)
      assert.ok(title && description, path)
      check(title, path)
      check(description, path)
      for (const preset of presets ?? []) check(preset.name ?? title, path)
      if (sceneCategory === 'motion') {
        for (const field of Object.values(options.properties)) {
          assert.ok(field.title, path)
          check(field.title, path)
        }
      }
    }
  }
  for (const name of await readdir(new URL('card/templates/', scenes))) {
    const path = directory + 'card/templates/' + name
    const { title, description, group, legacyId } = await json(path)
    assert.ok(title && description, path)
    check(title, path)
    check(description, path)
    if (legacyId) {
      assert.ok(group, path)
      check(group, path)
    }
  }
  for (const file of (await readdir(new URL('_sets/', scenes))).filter((name) => name.endsWith('.json'))) {
    const path = directory + '_sets/' + file
    const { name, description } = await json(path)
    assert.ok(name && description, path)
    check(name, path)
    check(description, path)
  }
  const gallery = directory + '_kit/card-gallery.mjs'
  for (const [literal] of (await read(gallery)).matchAll(/'(?:\\.|[^'\\])*'|"(?:\\.|[^"\\])*"/gsu)) {
    check(literal, gallery)
  }
})

test('새 분위기와 음원 이름은 쉬운 우리말을 쓴다', async () => {
  const [original, imported, sources] = await Promise.all([
    json('packages/scenes/_sfx/labels.json'), json('packages/scenes/_sfx/reelycut/sources.json'),
    json('packages/sounds/sources.json'),
  ])
  const sounds = [...Object.values(original), ...Object.values(imported).map(({ label }) => label)]
  assert.equal(Object.keys(lookNames).length, 10)
  assert.equal(Object.keys(original).length, 45) // WAV effects 42 + MP3 music 3.
  assert.deepEqual(Object.keys(original).sort(), Object.keys(sources).sort())
  assert.equal(Object.values(sources).filter(({ kind }) => kind !== 'bgm').length, 42)
  assert.equal(Object.values(sources).filter(({ kind }) => kind === 'bgm').length, 3)
  assert.equal(Object.keys(imported).length, 50)
  assert.equal(sounds.length, 95)
  for (const label of [...Object.values(lookNames), ...sounds]) {
    check(label, '분위기와 효과음')
    assert.match(label, /^[가-힣0-9 ]+$/u)
  }
})

test('외부 확장에서 사용자에게 표시하는 안내와 오류에 개발 용어가 없다', async () => {
  const adapter = 'packages/mcp-adapter/'
  for (const file of ['src/server.mjs', 'src/engine.mjs', 'src/workflow.mjs']) {
    const source = await read(adapter + file)
    // 코드 식별자는 검사 대상이 아니며 화면에 전달하는 문자열만 확인한다.
    for (const [literal] of source.matchAll(/'(?:\\.|[^'\\])*'|"(?:\\.|[^"\\])*"|`(?:\\.|[^`\\])*`/gsu)) check(literal, file)
  }
  for (const file of ['distribution/manifest.json', 'distribution/claude-code/.claude-plugin/plugin.json']) {
    check((await json(adapter + file)).description, file)
  }
  for (const file of ['README.md', 'skills/reel/SKILL.md']) check(await read(adapter + 'distribution/claude-code/' + file), file)
  const guide = await read('docs/mcp.md')
  const installation = guide.slice(0, guide.indexOf('## 저장소에서 묶음 만들기'))
  check(installation.replace(/https:\/\/[^)\s]+/gu, ''), 'docs/mcp.md 설치 안내')
  assert.throws(() => check('작업 번호를 확인해 주세요.', 'test'))
  check(creatorCopy('렌더 작업 번호와 API 연결을 확인해 주세요.'), '교체한 안내')
})
