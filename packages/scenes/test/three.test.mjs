import assert from 'node:assert/strict'
import { test } from 'node:test'
import { cp, mkdtemp, readFile, rm, stat, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { spawnSync } from 'node:child_process'
import { counterValue, paintCaption, paintCenterText } from '../three/_kit/hud.mjs'

const read = async (file) => JSON.parse(await readFile(new URL(file, import.meta.url), 'utf8'))

test('3D 장면·카메라 경로·공용 부품·Three.js r187을 카탈로그에 싣는다', async () => {
  const catalog = await read('../dist/catalog.json')
  const scene = catalog.scenes.find(({ id }) => id === 'three.alien-seoul')
  assert.equal(scene.kind, 'three')
  assert.equal(scene.module, 'scene.js')
  const shots = await read('../dist/three/alien-seoul/shots.json')
  assert.equal(shots.length, 6)
  assert.equal(shots[0].id, 'square-day')
  const authoredShots = await read('../three/alien-seoul/shots.json')
  const { default: moduleShots } = await import('../dist/three/alien-seoul/shots.mjs')
  assert.deepEqual(moduleShots, authoredShots)
  assert.deepEqual(shots, authoredShots)
  await assert.rejects(stat(new URL('../dist/three/alien-seoul/_kit', import.meta.url)), { code: 'ENOENT' })
  const source = await readFile(new URL('../dist/three/alien-seoul/scene.js', import.meta.url), 'utf8')
  assert.match(source, /shots.map/)
  assert.match(source, /import shots from '\.\/shots\.mjs'/)
  assert.match(source, /paintCaption/)
  const lib = await readFile(new URL('../dist/three/_kit/lib/three.core.js', import.meta.url), 'utf8')
  assert.match(lib, /REVISION = '187'/)
  assert.match(await readFile(new URL('../dist/three/_kit/lib/LICENSE', import.meta.url), 'utf8'), /MIT License/)
  await import('../dist/three/alien-seoul/scene.js')
})

test('공용 숫자판·한 줄 자막·중앙 문구는 시각을 되감아도 같은 값을 만든다', () => {
  const keys = [[0, 100], [10, 1]]
  assert.equal(counterValue(-1, keys), 100)
  assert.equal(counterValue(20, keys), 1)
  assert.ok(Math.abs(counterValue(5, keys) - 10) < 1e-10)
  const element = { style: {} }
  const lines = [[0, 2, '한 줄'], [3, 5, '다음 줄']]
  paintCaption(element, 1, lines)
  const original = structuredClone(element)
  paintCaption(element, 4, lines)
  paintCaption(element, 1, lines)
  assert.deepEqual(element, original)
  paintCaption(element, 2.5, lines)
  assert.equal(element.style.opacity, 0)
  assert.equal(element.textContent, '')
  paintCenterText(element, '<img>안녕<br>서울')
  assert.equal(element.textContent, '<img>안녕\n서울')
})

test('3D 경로 누락·중복 이름·공용 부품 금지 API가 있으면 빌드를 거부한다', async (t) => {
  const root = await mkdtemp(join(tmpdir(), 'shortcut-three-'))
  t.after(() => rm(root, { recursive: true, force: true }))
  await cp(new URL('../three/', import.meta.url), join(root, 'three'), { recursive: true })
  const build = () => spawnSync(process.execPath, [new URL('../build.mjs', import.meta.url).pathname, root], { encoding: 'utf8' })
  const shotsFile = join(root, 'three/alien-seoul/shots.json')
  const shots = JSON.parse(await readFile(shotsFile, 'utf8'))
  await rm(shotsFile)
  assert.notEqual(build().status, 0)
  await writeFile(shotsFile, JSON.stringify([shots[0], shots[0]]))
  assert.match(build().stderr, /3D 카메라 경로/)
  await writeFile(shotsFile, JSON.stringify(shots))
  const nestedKit = join(root, 'three/_kit/lib/json.js')
  await writeFile(nestedKit, "import shots from './shots.json' with { type: 'json' };")
  assert.match(build().stderr, /JSON 모듈을 불러올 수 없습니다.*three\/_kit\/lib\/json.js/)
  await rm(nestedKit)
  await writeFile(join(root, 'three/_kit/bad.mjs'), 'export const clock = Date.now()')
  assert.match(build().stderr, /3D 도구 모음에 금지 API/)
})
