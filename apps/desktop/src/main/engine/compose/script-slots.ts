import type { Deck, Plan, PlanItem, SceneCatalog } from '@short-cut/schema'
import { transcriptCopy, unfinishedPhrase } from './effect-copy.ts'
import type { ComposeInput } from './rules.ts'

// Catalogue and preset copy is example content unless it is an interface
// label, an action, or a purely decorative symbol.
const neutral = new Set(['전', '후', '반복', '기록', '목표', '다음 →', '링크 복사됨',
  '저장됨 · 컬렉션에 추가', '댓글에 남겨 주세요', '방금', '준비 완료', '팔로우 완료', '메시지', '여기', '여기!',
  '잠깐.', '댓글 알림', '저장', '추적 중', 'LIVE', 'REC', '도착!', '받는 법'])
const hidden = '\u200b'
const parts = (value: string) => value.split(/[|\n]/u).map((s) => s.replace(/[{}]/gu, '').trim())
const texts = (value: unknown): string[] => Array.isArray(value) ? value.flatMap(texts) :
  typeof value === 'string' ? parts(value) : []
type Field = { default?: unknown; maxLength?: number; items?: { maxLength?: number } }

export function checkScriptSlots(plan: Plan | Deck, catalog: SceneCatalog, input: ComposeInput, repair = false) {
  const counts = { sample_copy: 0, unfinished_phrase: 0 }
  const sources = [...input.lines.map(({ text }) => text), input.brief.topic ?? '', input.brief.keyword ?? '']
  const grounded = (value: string) => sources.some((line) => line.includes(value))
  const items: PlanItem[] = plan.kind === 'reel' ? plan.items : plan.slides.map((slide) => ({
    ...slide, sceneId: slide.cardId, start: 0, end: input.duration,
  }))
  for (const item of items) {
    const scene = catalog.scenes.find(({ id }) => id === item.sceneId)
    if (!scene) continue
    const preset = scene.presets?.find(({ id }) => id === item.presetId)
    const options = preset?.options ?? preset?.params ?? {}
    const fields = scene.options.properties as Record<string, Field>
    for (const slot of scene.textSlots) {
      const [key, child] = slot.replace('[]', '').split('.')
      const field = fields[key]
      const leaf = (value: unknown) => child && Array.isArray(value)
        ? value.map((row) => row?.[child]) : value
      const samples = new Set([field?.default, options[key]].flatMap((value) => texts(leaf(value))))
      const supplied = item.params[key]
      // Motion markup supplies its own sample when an override trims to empty.
      const useDefault = scene.category === 'motion' && typeof supplied === 'string' && !supplied.trim()
      const effective = useDefault ? field?.default : supplied ?? options[key] ?? field?.default
      const fix = (value: string) => {
        const rows = parts(value)
        const sample = rows.some((row) => samples.has(row) && /[\p{L}\p{N}]/u.test(row) && !neutral.has(row) && !grounded(row))
        const unfinished = rows.some((row) => unfinishedPhrase(row, input.lines))
        if (!sample && !unfinished) return value
        if (sample) counts.sample_copy++
        if (unfinished) counts.unfinished_phrase++
        if (!repair) return value
        // Supporting lines (handles, dates, credits, etc.) can be omitted.
        // Never relabel an account or a unit with an unrelated script word.
        const heading = item.params.text
        if (key === 'lines' && scene.id === 'title.hook' && typeof heading === 'string' &&
            input.lines.some(({ text }) => text.includes(heading))) return heading
        const blank = scene.kind === 'card' ? ' ' : hidden
        if (sample && !(scene.id === 'title.hook' && key === 'lines') && !['text', 'title', 'h', 'hd', 'heading', 'tt'].includes(key)) return blank
        const copy = transcriptCopy(item, input)
        const replacement = scene.kind === 'card' && /\{[^{}]+\}/u.test(value) ? `{${copy}}` : copy
        return copy && replacement.length <= (field?.items?.maxLength ?? field?.maxLength ?? Infinity) ? replacement : blank
      }
      if (typeof effective === 'string') {
        const result = fix(effective)
        if (repair && result !== effective) item.params[key] = result
      } else if (Array.isArray(effective)) {
        const result = effective.map((row) => typeof row === 'string' ? fix(row) :
          child && typeof row?.[child] === 'string' ? { ...row, [child]: fix(row[child]) } : row)
        if (repair && result.some((row, index) => row !== effective[index])) {
          if (key === 'lines' && scene.id === 'title.hook') {
            const lines = [...new Set(result)]
            item.params.lines = lines
            if (typeof item.params.boxLine === 'number') item.params.boxLine = Math.min(item.params.boxLine, lines.length)
          } else item.params[key] = result
        }
      }
    }
  }
  return counts
}
