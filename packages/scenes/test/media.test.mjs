import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { cp, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'
import { checkMedia } from '../check-media.mjs'

test('동봉 사진의 크기와 SHA-256을 검사하고 빌드에 그대로 복사한다', async (t) => {
  const directory = await mkdtemp(join(tmpdir(), 'shortcut-photos-'))
  t.after(() => rm(directory, { recursive: true, force: true }))
  await cp(new URL('../dist/_media/', import.meta.url), directory, { recursive: true })
  await checkMedia(directory)
  const manifest = join(directory, 'sources.json')
  const entries = JSON.parse(await readFile(manifest, 'utf8'))
  assert.equal(entries.filter(({ kind }) => kind === 'photo').length, 8)
  assert.equal(entries.filter(({ kind }) => kind === 'broll').length, 5)

  const entry = entries[0]
  const file = join(directory, entry.path)
  const jpeg = await readFile(file)
  const sof = jpeg.indexOf(Buffer.from([0xff, 0xc0]))
  assert.ok(sof > 0)
  jpeg.writeUInt16BE(1079, sof + 7)
  await writeFile(file, jpeg)
  await assert.rejects(checkMedia(directory), /SHA-256/u)
  entry.sha256 = createHash('sha256').update(jpeg).digest('hex')
  await writeFile(manifest, JSON.stringify(entries))
  await assert.rejects(checkMedia(directory), /1080×1920/u)
})
