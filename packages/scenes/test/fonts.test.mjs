import assert from 'node:assert/strict'
import { cp, mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join, sep } from 'node:path'
import { test } from 'node:test'
import { pathToFileURL } from 'node:url'
import { checkFonts } from '../../../tools/fonts/fetch.mjs'

test('동봉한 원본 글꼴과 OFL 고지의 SHA-256이 목록과 일치한다', async (t) => {
  const fonts = new URL('../_fonts/', import.meta.url)
  const files = Object.values(await checkFonts(fonts)).flatMap(({ files }) => files)
  assert.equal(files.length, 14)
  assert.equal(files.filter(({ source }) => source?.startsWith('ReelyCut 0.2.7')).length, 5)
  const folder = await mkdtemp(join(tmpdir(), 'shortcut-font-integrity-'))
  t.after(() => rm(folder, { recursive: true, force: true }))
  await cp(fonts, folder, { recursive: true })
  await writeFile(join(folder, 'black-han-sans', 'BlackHanSans-Regular.ttf'), 'changed')
  await assert.rejects(checkFonts(pathToFileURL(folder + sep)), /SHA-256/)
})
