import assert from 'node:assert/strict'
import { readdir, readFile } from 'node:fs/promises'
import test from 'node:test'

const motions = new URL('../motion/', import.meta.url)

test('모션 장면에서 글자 칸을 비웠을 때 홍보 문구가 나오지 않는다', async () => {
  const promotion = /릴리컷|reelycut|릴스\s*만들어/iu
  const fallback = /\bM\.txt\(\s*[^,\n]+,\s*((['"`])(?:\\[\s\S]|(?!\2)[^\\])*\2)\s*\)/gu
  for (const directory of await readdir(motions, { withFileTypes: true })) {
    if (!directory.isDirectory()) continue
    const path = `${directory.name}/scene.js`
    const script = await readFile(new URL(path, motions), 'utf8')
    for (const [, literal] of script.matchAll(fallback)) assert.doesNotMatch(literal, promotion, path)
  }
})

test('M02의 입력창 기본 문구와 대체 문구가 장면 목록과 일치한다', async () => {
  const manifest = JSON.parse(await readFile(new URL('m02/scene.json', motions), 'utf8'))
  const script = await readFile(new URL('m02/scene.js', motions), 'utf8')
  const expected = manifest.options.properties.msg.default
  const defaults = script.match(/"defaults": (\{[^]*?\}),/u)?.[1]
  assert.equal(JSON.parse(defaults).msg, expected)
  assert.equal(script.match(/M\.txt\("msg",\s*"([^"]*)"\)/u)?.[1], expected)
})
