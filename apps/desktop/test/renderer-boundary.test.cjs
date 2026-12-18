const { test } = require('node:test')
const assert = require('node:assert/strict')
const { readdir, readFile } = require('node:fs/promises')
const { resolve, join, dirname, relative } = require('node:path')
const desktop = resolve(__dirname, '..')

async function files(dir) {
  return (await Promise.all((await readdir(dir, { withFileTypes: true })).map((entry) =>
    entry.isDirectory() ? files(join(dir, entry.name)) : join(dir, entry.name)))).flat()
}

test('빌드된 화면에는 Ajv와 문자열 코드 실행이 없다', async () => {
  const scripts = (await files(join(desktop, 'out/renderer'))).filter((file) => file.endsWith('.js'))
  assert.ok(scripts.length, '먼저 데스크톱 빌드 필요')
  for (const file of scripts) {
    const source = await readFile(file, 'utf8')
    assert.equal(/ajv/iu.test(source), false, relative(desktop, file) + ': Ajv')
    assert.equal(/\b(?:new\s+)?Function\s*\(/u.test(source), false, relative(desktop, file) + ': 문자열 코드 실행')
  }
})

test('화면과 화면이 가져오는 공유 코드는 main을 참조하지 않는다', async () => {
  const pending = (await files(join(desktop, 'src/renderer'))).filter((file) => /\.[cm]?[jt]sx?$/u.test(file))
  const seen = new Set()
  while (pending.length) {
    const file = pending.pop()
    if (seen.has(file)) continue
    seen.add(file)
    const source = await readFile(file, 'utf8')
    const imports = source.matchAll(/(?:\bfrom\s*|\bimport\s*(?:\(\s*)?|\brequire\s*\(\s*)['"]([^'"]+)['"]/gu)
    for (const [, specifier] of imports) {
      if (!specifier.startsWith('.')) continue
      const target = resolve(dirname(file), specifier)
      assert.ok(!target.startsWith(join(desktop, 'src/main') + '/'), `${relative(desktop, file)} → ${specifier}`)
      if (/\.[cm]?[jt]sx?$/u.test(target)) pending.push(target)
    }
  }
})
