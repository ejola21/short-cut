import { execFile } from 'node:child_process'
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { createRequire } from 'node:module'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { promisify } from 'node:util'
import { formatDeckCaption } from '../../apps/desktop/src/main/engine/render/cardnews-job.ts'
import { validateDeck } from '../../apps/desktop/src/main/engine/render/decks.ts'
import { renderCardPages } from '../../apps/desktop/src/main/engine/render/frame-worker.ts'

const [, , source, destination] = process.argv
if (!source || !destination) throw new Error('사용법: review-cardnews.mjs <릴리컷 폴더> <결과 폴더>')
const root = fileURLToPath(new URL('../../', import.meta.url))
const appPath = join(root, 'apps/desktop')
const executable = createRequire(join(appPath, 'package.json'))('electron')
const catalog = JSON.parse(await readFile(join(root, 'packages/scenes/dist/catalog.json'), 'utf8'))
const review = ['T001', 'T003', 'T004', 'T009', 'T010', 'T012', 'T014', 'T019', 'T026', 'T030', 'T041', 'T058', 'T063', 'T073', 'T094']
const full = ['T001', 'T041', 'T058']
const directory = await mkdtemp(join(tmpdir(), 'shortcut-card-review-'))
const signal = AbortSignal.timeout(15 * 60_000)

try {
  const pages = []
  const templates = []
  for (const { legacyId, name, group, deck: sample } of catalog.templates.filter(({ legacyId }) => legacyId)) {
    const { deck, warnings } = validateDeck(sample, catalog)
    if (warnings.length) throw new Error(legacyId + ' ' + warnings.join('\n'))
    const folder = join(directory, legacyId)
    await mkdir(folder)
    const files = deck.slides.map((_, index) => join(folder, String(index + 1).padStart(2, '0') + '.png'))
    pages.push(...files.map((file, index) => ({ deck, index, file })))
    if (full.includes(legacyId)) await writeFile(join(folder, '캡션.txt'), formatDeckCaption(deck, catalog))
    templates.push({ legacyId, name, group, files })
  }
  const warn = (warnings) => { if (warnings.length) throw new Error(warnings.join('\n')) }
  await renderCardPages({ executable, appPath }, { jobDir: directory, signal, warn, trackChild: () => () => {} }, pages)
  const manifest = join(directory, 'review.json')
  await writeFile(manifest, JSON.stringify({ templates, review, full }))
  const { stdout } = await promisify(execFile)('python3',
    [join(import.meta.dirname, 'review-cardnews.py'), manifest, resolve(source), resolve(destination)],
    { signal, maxBuffer: 1024 * 1024 })
  process.stdout.write(stdout)
} finally {
  await rm(directory, { force: true, recursive: true })
}
