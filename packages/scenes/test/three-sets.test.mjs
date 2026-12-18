import assert from 'node:assert/strict'
import { test } from 'node:test'
import { readFile, readdir } from 'node:fs/promises'
import Ajv from 'ajv'
import * as THREE from '../three/_kit/lib/three.module.js'
import { createBuilders } from '../three/_kit/builders.mjs'
import { cameraAt, validateTimeline } from '../three/_kit/location.mjs'
import { hudAt } from '../three/_kit/hud.mjs'

const slugs = ['gwanghwamun', 'sejongdaero', 'underground-store', 'office', 'cheonggyecheon', 'subway']
const read = async path => JSON.parse(await readFile(new URL(path, import.meta.url), 'utf8'))

test('세트 6개·경로·10초 견본·옵션을 카탈로그에 싣는다', async () => {
  const catalog = await read('../dist/catalog.json')
  const ajv = new Ajv()
  for (const slug of slugs) {
    const manifest = await read(`../three/${slug}/scene.json`)
    const paths = await read(`../three/${slug}/shots.json`)
    assert.ok(catalog.scenes.some(scene => scene.id === manifest.id && scene.kind === 'three'))
    assert.ok(paths.length >= 4)
    assert.equal(new Set(paths.map(path => path.id)).size, paths.length)
    for (const path of paths) {
      assert.match(path.id, /^[a-z][a-z\d-]*$/u)
      for (const field of ['from', 'to', 'targetFrom', 'targetTo']) {
        assert.equal(path[field].length, 3)
        assert.ok(path[field].every(Number.isFinite))
      }
      assert.ok(path.fov >= 55 && path.fov <= 64)
      assert.ok(path.from[1] >= 1.5 && path.from[1] <= 1.65)
    }
    const params = manifest.sample.items[0].params
    const validate = ajv.compile(manifest.options)
    assert.ok(validate(params), JSON.stringify(validate.errors))
    assert.ok(manifest.sample.source.durationSec >= 8 && manifest.sample.source.durationSec <= 12)
    validateTimeline(params, paths)
    assert.equal(validate({ ...params, shots: [{ name: 'unknown', start: 0, end: 1 }] }), false)
    assert.equal(validate({ ...params, shots: [{ name: 'arrive', start: 0, end: 1, coordinates: [0, 0, 0] }] }), false)
    assert.equal(validate({ ...params, props: ['unknown'] }), false)
    assert.equal(validate({ ...params, time: 'unknown' }), false)
    assert.equal(validate({ ...params, counter: { label: '수', unit: '개', values: [[0]] } }), false)
    assert.throws(() => validateTimeline({ shots: [{ name: 'arrive', start: 3, end: 2 }] }, paths))
    assert.throws(() => validateTimeline({ shots: [{ name: 'arrive', start: 0, end: 3 }, { name: 'walk', start: 2, end: 4 }] }, paths))
    const { default: built } = await import(`../dist/three/${slug}/shots.mjs`)
    assert.deepEqual(built, paths)
    const { create } = await import(`../dist/three/${slug}/scene.js`)
    assert.equal(typeof create, 'function')
  }
})

test('모든 카메라 경로는 세트에 선언한 이동 경계 안에 머문다', async () => {
  for (const slug of slugs) {
    const paths = await read(`../three/${slug}/shots.json`)
    const manifest = await read(`../three/${slug}/scene.json`)
    const bounds = paths[0].bounds
    for (const field of ['min', 'max']) {
      assert.equal(bounds?.[field]?.length, 3, `${slug}: bounds.${field}`)
      assert.ok(bounds[field].every(Number.isFinite), slug)
    }
    assert.ok(bounds.min.every((value, axis) => value < bounds.max[axis]), slug)
    for (const path of paths) {
      // 같은 세트의 경계를 모든 경로에 명시해 기존 배열 형식을 유지한다.
      assert.deepEqual(path.bounds, bounds, `${slug}/${path.id}: bounds`)
      const cue = manifest.sample.items[0].params.shots.find(cue => cue.name === path.id)
      assert.ok(cue, `${slug}/${path.id}: 견본 시간 구간`)
      // 긴 재생 구간에서도 걷기 흔들림의 최대 3cm를 포함한다.
      for (let sample = 0; sample <= 100; sample++) {
        const t = cue.start + (cue.end - cue.start) * sample / 100
        const { position } = cameraAt(t, [cue], paths)
        for (let axis = 0; axis < 3; axis++) {
          assert.ok(position[axis] >= bounds.min[axis] && position[axis] <= bounds.max[axis],
            `${slug}/${path.id}: t=${t}, axis=${axis}, position=${position}`)
          const base = path.from[axis] + (path.to[axis] - path.from[axis]) * sample / 100
          const bob = path.bob && axis === 1 ? 0.03 : 0
          assert.ok(base >= bounds.min[axis] && base + bob <= bounds.max[axis],
            `${slug}/${path.id}: 최대 흔들림을 포함한 경계`)
        }
      }
    }
  }
})

test('실내 둘러보기·반전은 첫 순간부터 장소 특징을 화면 안전 영역에 담는다', async () => {
  // 경계 안에서도 벽이나 천장을 바라볼 수 있으므로 시선도 별도로 검사한다.
  const landmarks = {
    subway: {
      'look-up': [[0.95, 1.74, -1], [1.52, 1.4, -1]], // 손잡이·창문
      reversal: [[0.95, 1.74, 5], [1.52, 1.4, 5]],
    },
    'underground-store': {
      'look-up': [[0, 1.8, -0.62], [0, 1.4, -0.62]], // 선반 위·가운데 칸
      reversal: [[0, 1.8, -0.62], [0, 1.4, -0.62]],
    },
  }
  for (const [slug, shots] of Object.entries(landmarks)) {
    const paths = await read(`../three/${slug}/shots.json`)
    const manifest = await read(`../three/${slug}/scene.json`)
    for (const [name, points] of Object.entries(shots)) {
      const cue = manifest.sample.items[0].params.shots.find(cue => cue.name === name)
      for (let sample = 0; sample <= 40; sample++) {
        const t = cue.start + (cue.end - cue.start) * sample / 40
        const state = cameraAt(t, [cue], paths)
        const camera = new THREE.PerspectiveCamera(state.shot.fov, 9 / 16, 0.02, 100)
        camera.position.set(...state.position)
        camera.lookAt(...state.target)
        camera.updateMatrixWorld(true)
        for (const point of points) {
          const projected = new THREE.Vector3(...point).project(camera)
          const height = (1 - projected.y) / 2
          assert.ok(projected.z > -1 && projected.z < 1 && Math.abs(projected.x) < 0.9 &&
            height >= 0.15 && height <= 0.58,
          `${slug}/${name}: t=${t}, landmark=${point}, screen=${projected.toArray()}`)
        }
      }
    }
  }
})

test('전체 시각 숫자판·문구가 항목 경계를 넘어 이어지고 되감기에 일치한다', () => {
  const params = { counter: { label: '수', unit: '개', values: [[0, 20], [20, 0], [30, -10]] },
    captions: [{ t: 0, text: '첫 장면' }, { t: 10, text: '다음 장면' }, { t: 12, text: '' }],
    center: [{ t: 0, text: '제목' }, { t: 2.7, text: '' }] }
  assert.deepEqual(hudAt(10, 0, params), hudAt(0, 10, params))
  assert.deepEqual(hudAt(0, 10, params), { value: 10, caption: '다음 장면', center: '' })
  assert.equal(hudAt(25, 0, params).value, -5)
  assert.equal(hudAt(35, 0, params).value, -10)
  assert.equal(hudAt(12, 0, params).caption, '')
  const before = hudAt(1, 0, params)
  hudAt(25, 0, params)
  assert.deepEqual(hudAt(1, 0, params), before)
  assert.throws(() => validateTimeline({ shots: [], counter: { values: [[1, 1], [1, 2]] } }, []))
  assert.throws(() => validateTimeline({ shots: [], captions: [{ t: 2 }, { t: 1 }] }, []))
})

test('경로 밖 구간과 경계는 직전 화면을 유지한다', async () => {
  const paths = await read('../three/office/shots.json')
  const timeline = [{ name: 'arrive', start: 1, end: 2 }, { name: 'walk', start: 4, end: 5 }]
  assert.equal(cameraAt(0, timeline, paths).k, 0)
  assert.equal(cameraAt(3, timeline, paths).shot.id, 'arrive')
  assert.equal(cameraAt(3, timeline, paths).k, 1)
  assert.equal(cameraAt(4, timeline, paths).shot.id, 'walk')
  assert.equal(cameraAt(6, timeline, paths).k, 1)
})

// WebGL과 Electron 없이 실제 Three.js 모양과 행렬로 세트 조립·되감기를 검사한다.
// 캔버스 글자와 환경맵의 픽셀 검사는 외부 렌더에서 수행한다.
test('세트 6개를 조립하고 소품·행렬을 되감아도 같은 상태를 만든다', async t => {
  const previous = globalThis.document
  const context = new Proxy({}, { get: () => () => {} })
  globalThis.document = { createElement: () => ({ getContext: () => context }) }
  t.after(() => { globalThis.document = previous })
  const snapshot = scene => {
    scene.updateMatrixWorld(true)
    const values = []
    scene.traverse(object => values.push({ matrix: object.matrixWorld.toArray(), visible: object.visible,
      instances: object.instanceMatrix ? Array.from(object.instanceMatrix.array) : undefined }))
    return values
  }
  for (const slug of slugs) {
    const { buildSet } = await import(`../dist/three/_kit/set-${slug}.mjs`)
    const manifest = await read(`../three/${slug}/scene.json`)
    const paths = await read(`../three/${slug}/shots.json`)
    const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(62)
    scene.add(camera)
    const kit = createBuilders(scene, camera, undefined, () => new THREE.Texture())
    const set = buildSet(scene, camera, kit)
    const props = new Set(manifest.sample.items[0].params.props)
    function update(t) {
      const state = cameraAt(t, manifest.sample.items[0].params.shots, paths)
      camera.position.set(...state.position); camera.lookAt(...state.target); camera.updateMatrixWorld(true)
      set.group.updateMatrixWorld(true)
      set.update(t, state.shot, state.k, props)
      return snapshot(scene)
    }
    for (const time of [0, 1, 3, 5, 7, 9]) {
      const before = update(time)
      update(9.5); update(0)
      assert.deepEqual(update(time), before, `${slug}: ${time}`)
    }
    const sceneState = update(7)
    props.clear(); props.add('emptied')
    const empty = update(7)
    assert.notDeepEqual(empty, sceneState, slug)
    kit.dispose()
  }
})

test('장면·공용 모듈은 금지 API·CSS 움직임·JSON 가져오기를 쓰지 않는다', async () => {
  async function scan(directory, vendor = false) {
    for (const entry of await readdir(directory, { withFileTypes: true })) {
      const path = new URL(entry.name + (entry.isDirectory() ? '/' : ''), directory)
      if (entry.isDirectory()) { await scan(path, vendor || entry.name === 'lib'); continue }
      if (!/\.(?:mjs|js)$/u.test(entry.name)) continue
      const source = await readFile(path, 'utf8')
      assert.doesNotMatch(source, /\bimport\b[^;\n]*['"][^'"]+\.json['"]/u, path.pathname)
      if (vendor) continue // 동봉 r187 원본 내부의 사용하지 않는 비결정적 API는 기존 허용 범위.
      assert.doesNotMatch(source, /\b(?:Date\s*\.\s*now|Math\s*\.\s*random|performance\s*\.\s*now|setTimeout|setInterval|requestAnimationFrame)\b/u, path.pathname)
      assert.doesNotMatch(source, /@keyframes\b|(?:animation|transition)(?:-[\w-]+)?\s*:/u, path.pathname)
    }
  }
  await scan(new URL('../three/', import.meta.url))
})
