import { monotonicFactory } from 'ulid'
import type { Deck, SceneCatalog } from '@short-cut/schema'
import schema from '../../../../../../packages/schema/deck.schema.json' with { type: 'json' }
import { invalidInput } from '../errors.ts'
import type { enginePaths } from '../paths.ts'
import { isId } from '../types.ts'
import { ajv } from '../validation.ts'
import { readSnapshot, saveSnapshot } from './snapshots.ts'
import { normalizeOptions } from './validate-plan.ts'

type Paths = ReturnType<typeof enginePaths>
const checkDeck = ajv.compile<Deck>(schema)
const nextId = monotonicFactory()

export function parseDeck(raw: unknown) {
  const deck = structuredClone(raw)
  if (!checkDeck(deck) || new Set(deck.slides.map(({ id }) => id)).size !== deck.slides.length) {
    throw invalidInput('카드뉴스 묶음 형식을 확인해 주세요.')
  }
  return deck
}

export function validateDeck(raw: unknown, catalog: SceneCatalog) {
  const deck = parseDeck(raw)
  const cards = new Map(catalog.scenes.filter(({ kind }) => kind === 'card').map((entry) => [entry.id, entry]))
  const warnings: string[] = []
  deck.slides = deck.slides.filter((slide) => {
    const card = cards.get(slide.cardId)
    const warn = (message: string) => warnings.push(`카드 ${slide.id} ${message}`)
    if (!card) {
      warn('목록에 없어 건너뛰었습니다.')
      return false
    }
    if (!normalizeOptions(slide, card, warn)) {
      warn('필요한 글자를 채우지 못해 건너뛰었습니다.')
      return false
    }
    return true
  })
  if (!deck.slides.length) throw invalidInput('그릴 수 있는 카드가 없습니다.')
  if (deck.slides[0].cardId !== 'card.cover') warnings.push('첫 장에 표지 카드를 넣는 것을 권장해요.')
  if (deck.slides.at(-1)?.cardId !== 'card.cta') warnings.push('마지막 장에 마무리 권유 카드를 넣는 것을 권장해요.')
  return { deck, warnings }
}

export function saveDeck(paths: Paths, project: string, raw: unknown) {
  if (!isId(project)) throw invalidInput('프로젝트 식별자를 확인해 주세요.')
  parseDeck(raw)
  const id = nextId()
  return saveSnapshot(paths.deck(project, id), id, raw)
}

export async function readDeck(paths: Paths, project: string, id?: string) {
  if (!isId(project)) throw invalidInput('프로젝트 식별자를 확인해 주세요.')
  const result = await readSnapshot((selected) => paths.deck(project, selected), id, '카드뉴스 묶음')
  return { id: result.id, deck: parseDeck(result.data) }
}
