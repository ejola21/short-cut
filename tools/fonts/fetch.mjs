import { createHash } from 'node:crypto'
import { execFileSync } from 'node:child_process'
import { mkdtemp, mkdir, readFile, readdir, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'

const fontDirectory = new URL('../../packages/scenes/_fonts/', import.meta.url)
const hash = (bytes) => createHash('sha256').update(bytes).digest('hex')

function verify(bytes, expected, file) {
  if (hash(bytes) !== expected) throw new Error(`글꼴 자원의 SHA-256이 다릅니다. ${file}`)
  return bytes
}

export async function checkFonts(directory = fontDirectory) {
  const sources = JSON.parse(await readFile(new URL('sources.json', directory), 'utf8'))
  for (const [id, entry] of Object.entries(sources)) {
    const folder = new URL(`${id}/`, directory)
    const expected = new Set(['OFL.txt', ...entry.files.flatMap(({ file, notice }) => [file, ...(notice ? [notice.file] : [])])])
    for (const name of await readdir(folder)) {
      if (!expected.has(name)) throw new Error(`목록에 없는 글꼴 자원입니다. ${id}/${name}`)
    }
    verify(await readFile(new URL('OFL.txt', folder)), entry.license.sha256, `${id}/OFL.txt`)
    for (const file of entry.files) {
      verify(await readFile(new URL(file.file, folder)), file.sha256, file.file)
      if (file.notice) verify(await readFile(new URL(file.notice.file, folder)), file.notice.sha256, file.notice.file)
    }
  }
  return sources
}

async function download(url, expected) {
  const response = await fetch(url, { signal: AbortSignal.timeout(120_000) })
  if (!response.ok) throw new Error(`공식 글꼴 자원을 받지 못했습니다. ${response.status} ${url}`)
  return verify(Buffer.from(await response.arrayBuffer()), expected, url)
}

async function fetchFonts() {
  const sources = JSON.parse(await readFile(new URL('sources.json', fontDirectory), 'utf8'))
  const scratch = await mkdtemp(join(tmpdir(), 'shortcut-fonts-'))
  try {
    for (const [id, entry] of Object.entries(sources)) {
      const folder = new URL(`${id}/`, fontDirectory)
      let license = entry.license.bundled ? await readFile(new URL('OFL.txt', folder))
        : await download(entry.license.url, entry.license.sourceSha256)
      if (entry.license.sourceNotice) {
        const text = license.toString('utf8')
        license = Buffer.from(`${entry.copyright}\n\n${text.slice(text.indexOf('-----------------------------------------------------------'))}`)
      }
      const list = new Map([['OFL.txt', verify(license, entry.license.sha256, `${id}/OFL.txt`)]])
      if (entry.archive) await writeFile(join(scratch, 'font.zip'), await download(entry.archive.url, entry.archive.sha256))
      for (const file of entry.files) {
        if (file.source) continue // 가져온 파일은 저장소에 원본 그대로 동봉하고 checkFonts에서 확인한다.
        const data = file.entry
          ? execFileSync('tar', ['-xOf', join(scratch, 'font.zip'), file.entry], { maxBuffer: 16 * 1024 * 1024 })
          : await download(file.url, file.sha256)
        list.set(file.file, verify(data, file.sha256, file.file))
      }
      await mkdir(folder, { recursive: true })
      for (const [name, data] of list) await writeFile(new URL(name, folder), data)
    }
  } finally {
    await rm(scratch, { recursive: true, force: true })
  }
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  if (!process.argv.includes('--check')) await fetchFonts()
  await checkFonts()
}
