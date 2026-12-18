import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { createOverseas } from '../_kit/overseas-scene.mjs'

// Minimal DOM for seek/state checks; this does not launch Electron or draw pixels.
function dom() {
  const create = () => ({ style: {}, dataset: {}, children: [], textContent: '', append(child) { this.children.push(child) }, remove() {},
    getContext() { return { measureText(s) { return { width: s.length * 90 } } } } })
  return { createElement: create, fonts: { load: async () => [] } }
}
function snapshot(node) { return JSON.stringify({ text: node.textContent, style: node.style, children: node.children.map((c) => JSON.parse(snapshot(c))) }) }
test('해외 꾸밈 4종: ready·앞뒤 seek 결정성·제목 띠·출처·자막', async () => {
  const previous = globalThis.document
  globalThis.document = dom()
  try {
    for (const template of ['daesa', 'banung', 'haeseol', 'haeseol_daesa']) {
      const root = document.createElement('div')
      const scene = createOverseas(root, { size: { width: 540, height: 960 }, duration: 10, params: {
        titleBand: ['첫 제목', '다음 제목'], titleSec: 1.3, credit: '출처: 시험 · CC BY', layout: 'full',
        events: [{ t0: 2, t1: 3, text: '한국어 자막', kind: 'narr' }],
      } }, template)
      assert.ok(scene.ready); await scene.ready
      scene.seek(2.1); const first = snapshot(root)
      scene.seek(.2); const title = snapshot(root)
      assert.notEqual(first, title)
      scene.seek(2.1); assert.equal(snapshot(root), first)
      assert.match(first, /출처: 시험/)
      assert.match(first, /scale\(0.5\)/)
      const band = root.children[0].children[0]
      assert.equal(band.style.display, 'none')
      scene.seek(.2); assert.equal(band.style.display, '')
    }
  } finally { globalThis.document = previous }
})
test('해외 세트·공통 장면은 시간과 난수·CSS 애니메이션을 사용하지 않는다', async () => {
  for (const path of ['../_kit/overseas-scene.mjs', '../_kit/overseas.mjs']) {
    const source = await readFile(new URL(path, import.meta.url), 'utf8')
    assert.doesNotMatch(source, /Date\.now|Math\.random|setTimeout|setInterval|requestAnimationFrame|animation\s*:/u)
  }
})


test('해외 프레임 안 대사·해설·강조는 스킬 좌표를 지킨다(full·square·tall1350·칸 틀)', async () => {
  const previous = globalThis.document
  globalThis.document = dom()
  // Original bos.py anchors, in 1080×1920 design pixels; these intentionally
  // differ from the generic overlay safe area (8%..80% height, 88% width).
  const anchors = {
    daesa: [['bottom', 1480], ['bottom', 1480], ['bottom', 1520]],
    banung: [['center', 1130], ['center', 1126], ['center', 1130]],
    haeseol: [['center', 1355], ['center', 1210], ['center', 1210]],
    haeseol_daesa: [['bottom', 1517], ['center', 959], ['bottom', 1517]],
  }
  try {
    for (const [template, positions] of Object.entries(anchors)) for (const layout of ['full', 'square', 'tall1350']) {
      for (const boxAll of template === 'haeseol_daesa' ? [false, true] : [false]) {
        const root = document.createElement('div')
        const kinds = ['dlg', 'narr', 'big']
        const scene = createOverseas(root, { size: { width: 360, height: 640 }, duration: 10, params: {
          titleBand: ['첫 제목', '다음 제목'], titleSec: 3.6, credit: '출처: 시험', layout, boxAll,
          events: kinds.map((kind) => ({ t0: 0, t1: 10, text: kind, kind })),
        } }, template)
        await scene.ready
        const stage = root.children[0]
        const nodes = stage.children.slice(3, 6) // band, two titles, then three event elements
        for (const time of [1, 5, 1]) {
          scene.seek(time)
          for (const [i, node] of nodes.entries()) {
            const boxed = template === 'haeseol_daesa' && (boxAll || time < 3.6) && kinds[i] !== 'big'
            const [anchor, y] = boxed ? ['bottom', 1530] : positions[i]
            const label = `${template}/${layout}/${boxAll}/${kinds[i]}/${time}`
            assert.equal(node.style.display, '', label)
            assert.equal(node.style.top, `${y}px`, label)
            assert.ok(node.style.transform.includes(`translateY(${anchor === 'bottom' ? '-100%' : '-50%'})`), label)
            assert.equal(node.style.left, template === 'banung' && kinds[i] !== 'narr' ? '540px' : '40px', label)
            assert.equal(node.style.opacity, '1', label)
          }
          assert.equal(stage.children.at(-1).style.top, '1860px', '출처는 별도 하단 띠 위치')
        }
        assert.equal(stage.style.overflow, 'hidden', '내부 글자도 전체 프레임 밖으로 넘치지 않음')
      }
    }
  } finally { globalThis.document = previous }
})
