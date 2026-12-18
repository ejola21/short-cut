const { test } = require('node:test')
const assert = require('node:assert/strict')
const { frameIds, overseasLimits, auditOverseasPlan, auditTimes } = require('../fixtures/overseas-safe-area.cjs')
const catalog = require('../../../packages/scenes/dist/catalog.json')
const size = { width: 1080, height: 1920 }
const generic = { top: 153.6, right: 950.4, bottom: 1536 }
const safe = (box, limits) => box.top >= limits.top - 1 && box.bottom <= limits.bottom + 1 && box.right <= limits.right + 1

test('27개 세트 중 해외 프레임 4개를 빠짐없이 감사하고 짧은 글·긴 글·각 글자 종류를 넣는다', () => {
  assert.equal(catalog.sets.length, 27)
  assert.equal(catalog.sets.filter(({ id }) => /^S\d+$/u.test(id)).length, 23)
  const sets = catalog.sets.filter(({ id }) => id.startsWith('overseas-'))
  assert.equal(sets.length, 4)
  assert.deepEqual(new Set(sets.flatMap(({ items }) => items.map(({ sceneId }) => sceneId))), frameIds)
  for (const { items } of sets) {
    const plan = { items: items.map((i) => ({ ...i, id: 'test' })) }
    const short = auditOverseasPlan(plan, 'default'), long = auditOverseasPlan(plan, 'long')
    assert.notDeepEqual(short, long)
    for (const p of [short, long]) {
      const events = p.items[0].params.events
      assert.equal(events.length, 6)
      for (const kind of ['dlg', 'narr', 'big']) for (const offset of [0, 4]) {
        assert.ok(events.some((e) => e.kind === kind && e.t0 >= offset && e.t0 < offset + 2))
      }
      assert.ok(events.every((e) => auditTimes.some((t) => t >= e.t0 && t < e.t1)))
    }
    assert.deepEqual(plan.items[0].params.events, [], '견본 원본은 수정하지 않음')
  }
})
test('고정 제목·출처만 전체 프레임 허용, 모든 내부 글자는 인스타 위·아래 경계를 계속 검사한다', () => {
  for (const asset of frameIds) {
    for (const overseasPart of ['title', 'credit']) assert.deepEqual(overseasLimits({ asset, overseasPart }, size, generic), { top: 0, right: 1080, bottom: 1920 })
    for (const overseasPart of ['dlg', 'narr', 'big']) {
      const limits = overseasLimits({ asset, overseasPart }, size, generic)
      assert.deepEqual(limits, { ...generic, right: 1080 })
      assert.ok(safe({ top: 900, bottom: 1480, right: 1040 }, limits), 'AD-92 가운데 글자 오른쪽 40px 여백 허용')
      assert.ok(!safe({ top: 100, bottom: 1480, right: 1040 }, limits), '위쪽 마스크를 무시하지 않음')
      assert.ok(!safe({ top: 900, bottom: 1560, right: 1040 }, limits), '아래쪽 마스크를 무시하지 않음')
    }
  }
  for (const box of [{ asset: 'overseas.caption', overseasPart: 'title' }, { asset: 'caption.pop', overseasPart: 'credit' }, { asset: 'overseas.daesa' }]) assert.equal(overseasLimits(box, size, generic), generic)
})
test('해설+대사 칸 틀 해설의 등장 확대만 실제 글자 높이에 따른 아래쪽 돌출 허용', () => {
  const box = { asset: 'overseas.haeseol-daesa', overseasPart: 'narr', overseasBoxed: true, overseasEntering: true, overseasScale: 1.22, overseasTextHeight: 400 }
  const limits = overseasLimits(box, size, generic)
  assert.ok(Math.abs(limits.bottom - 1574) < 1e-8)
  assert.ok(safe({ top: 1000, bottom: 1574, right: 1040 }, limits))
  assert.ok(!safe({ top: 1000, bottom: 1590, right: 1040 }, limits))
  for (const change of [{ overseasBoxed: false }, { overseasEntering: false }, { overseasPart: 'dlg' }, { asset: 'overseas.daesa' }]) assert.equal(overseasLimits({ ...box, ...change }, size, generic).bottom, generic.bottom)
})
