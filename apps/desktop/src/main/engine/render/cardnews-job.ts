import { constants } from 'node:fs'
import { copyFile, mkdir, rm, rmdir, writeFile } from 'node:fs/promises'
import { basename, dirname, join } from 'node:path'
import type { Artifact, Deck, SceneCatalog } from '@short-cut/schema'
import { invalidInput } from '../errors.ts'
import type { JobHandler } from '../handlers.ts'
import type { enginePaths } from '../paths.ts'
import { ulidPattern } from '../types.ts'
import { parseDeck, readDeck, saveDeck, validateDeck } from './decks.ts'
import { renderCardStills } from './frame-worker.ts'
import { fileArtifact, outputName } from './render-job.ts'
import type { RenderDependencies } from './render-job.ts'

const deckId = { type: 'string', pattern: ulidPattern }
const inputSchema = {
  type: 'object', additionalProperties: false, required: ['outputName'],
  properties: { export: { type: 'boolean' }, deckId, deck: { type: ['object', 'null'] }, outputName: { type: 'string', minLength: 1 } },
  oneOf: [
    { required: ['deckId'], properties: { export: { type: 'boolean' }, deckId, deck: { type: 'null' } } },
    { required: ['deck'], properties: { deckId: false, deck: { type: 'object' } } },
  ],
}

const defaultTags = ['#영어표현', '#영어공부', '#카드뉴스', '#저장필수']
const cleanLine = (value: string) => value.replace(/[{}]/gu, '').replace(/\s+/gu, ' ').trim()

function summary(params: Record<string, unknown>, key: string) {
  let value: unknown = params
  for (const part of key.replace(/\[(\d+)\]/gu, '.$1').split('.')) {
    value = value && typeof value === 'object' && Object.hasOwn(value, part)
      ? (value as Record<string, unknown>)[part] : undefined
  }
  return typeof value === 'string' ? cleanLine(value) : ''
}

export function formatDeckCaption(deck: Deck, catalog: SceneCatalog) {
  const keys = new Map(catalog.scenes.map(({ id, summaryKey }) => [id, summaryKey]))
  return [cleanLine(deck.title), ...deck.slides.map((slide) => summary(slide.params, keys.get(slide.cardId) ?? '')),
    '', (deck.caption?.hashtags ?? defaultTags).map(cleanLine).join(' ')].join('\n') + '\n'
}

async function exportDeck(files: string[], directory: string, name: string, signal: AbortSignal) {
  const parent = join(directory, '카드뉴스')
  await mkdir(parent, { recursive: true })
  for (let index = 1; ; index++) {
    signal.throwIfAborted()
    const destination = join(parent, index === 1 ? name : `${name} (${index})`)
    try { await mkdir(destination) } catch (error) {
      if ((error as NodeJS.ErrnoException).code === 'EEXIST') continue
      throw error
    }
    const copied = []
    try {
      for (const source of files) {
        signal.throwIfAborted()
        const target = join(destination, basename(source))
        await copyFile(source, target, constants.COPYFILE_EXCL)
        copied.push(target)
      }
      signal.throwIfAborted()
      return destination
    } catch (error) {
      await Promise.allSettled(copied.map((file) => rm(file, { force: true })))
      await rmdir(destination).catch(() => undefined)
      throw error
    }
  }
}

export function cardnewsHandler(paths: ReturnType<typeof enginePaths>, dependencies: RenderDependencies): JobHandler {
  return {
    type: 'cardnews', lane: 'render', inputSchema,
    async preflight(input, project) {
      outputName(input.outputName)
      if (typeof input.deckId === 'string') await readDeck(paths, project.id, input.deckId)
      else if (input.deck) parseDeck(input.deck)
      else throw invalidInput('카드뉴스 묶음을 선택해 주세요.')
    },
    async run(ctx) {
      const { projectId, id } = ctx.job
      const artifact = (name: string) => paths.artifact(projectId, id, name).file
      ctx.progress('validate', 0, '카드뉴스 묶음을 확인하는 중입니다.')
      const raw = typeof ctx.input.deckId === 'string'
        ? (await readDeck(paths, projectId, ctx.input.deckId)).deck
        : ctx.input.deck
      const { deck, warnings } = validateDeck(raw, dependencies.catalog)
      if (typeof ctx.input.deckId !== 'string') await saveDeck(paths, projectId, raw)
      await ctx.warn(warnings)
      const files = deck.slides.map((_, index) => artifact(`${String(index + 1).padStart(2, '0')}.png`))
      const sheet = artifact('한눈에보기.jpg'), caption = artifact('캡션.txt')
      await mkdir(dirname(sheet), { recursive: true })
      ctx.progress('frames', 10, '카드와 한눈에보기 그림을 만드는 중입니다.')
      await renderCardStills(dependencies.worker, ctx, deck, files, sheet)
      await writeFile(caption, formatDeckCaption(deck, dependencies.catalog), 'utf8')
      ctx.progress('finalize', 90, '카드뉴스 결과물을 보관하는 중입니다.')
      let exportPath: string | undefined
      try {
        if (ctx.input.export !== false) exportPath = await exportDeck([...files, sheet, caption], dependencies.outputDir, outputName(ctx.input.outputName), ctx.signal)
      } catch {
        ctx.signal.throwIfAborted()
        await ctx.warn(['결과 폴더에 카드뉴스를 복사하지 못했어요. 작업 폴더에 결과물을 남겼어요.'])
      }
      const artifacts: Artifact[] = await Promise.all([
        ...files.map((file, index) => fileArtifact(file, 'image', `카드 ${index + 1}`)),
        fileArtifact(sheet, 'image', '한눈에보기'),
        fileArtifact(caption, 'text', '게시 캡션'),
      ])
      return { artifacts, exportPath }
    },
  }
}
