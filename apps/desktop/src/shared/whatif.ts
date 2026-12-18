import type { SceneCatalog, WhatifCounter, WhatifStory, WhatifStoryInput } from '@short-cut/schema'

export function whatifSets(catalog: SceneCatalog) {
  return catalog.scenes.filter(({ kind, options }) => kind === 'three' &&
    Boolean((options.properties as Record<string, unknown> | undefined)?.shots))
}
export function whatifShots(catalog: SceneCatalog) {
  return whatifSets(catalog).flatMap((scene) => {
    const properties = scene.options.properties as { shots: { items: { properties: { name: { enum: string[] } } } } }
    return properties.shots.items.properties.name.enum.map((shot) => `${scene.id}/${shot}`)
  })
}
const assumed = (text: string) => text.includes('(가정)')
const numbered = (text: string) => /[0-9０-９]|[영일이삼사오육칠팔구십백천만억조]+\s*(?:명|초|분|시간|일|주|개월|년|개|미터|킬로|퍼센트)/u.test(text)
const note = (text?: string) => Boolean(text?.trim())

export function whatifRuleErrors(story: WhatifStory, catalog: SceneCatalog, seconds: number, input?: WhatifStoryInput): string[] {
  const errors: string[] = []
  if (![45, 60, 75].includes(seconds)) errors.push('길이는 45초, 60초, 75초 중 골라 주세요.')
  const shots = new Set(whatifShots(catalog))
  const sets = new Set(whatifSets(catalog).map(({ id }) => id))
  if (input?.counter) {
    const requested = defaultCounter(input)
    if (Object.entries(requested).some(([key, value]) => story.counter[key as keyof WhatifCounter] !== value)) {
      errors.push('선택한 숫자판의 값과 출처 메모를 유지해 주세요. 출처가 없으면 이름에 (가정)을 붙여 주세요.')
    }
  }
  const first = story.beats[0]
  if (!sets.has(story.set) || !first.setShot.startsWith(`${story.set}/`)) errors.push('첫 장소를 확인해 주세요.')
  if (input && (story.set !== input.firstSet || story.question !== input.question)) errors.push('입력한 질문과 첫 장소를 유지해 주세요.')
  if (first.t !== 0 || first.centerTitle !== story.question) errors.push('0초에 질문을 중앙 제목으로 넣어 주세요.')
  if (!story.question.trim().endsWith('?')) errors.push('제목을 질문으로 끝내 주세요.')
  const choices = story.ending.trim().replace(/\?$/u, '').split(/\s*(?:,|또는|아니면|\/)\s*/u)
  if (!story.ending.trim().endsWith('?') || choices.length !== 2 || choices.some((choice) => !choice.trim())) errors.push('끝에는 두 가지 중 고르는 질문을 넣어 주세요.')
  if (new Set(story.beats.map(({ setShot }) => setShot.split('/')[0])).size > 5) errors.push('장소는 다섯 곳까지 골라 주세요.')
  if (story.counter.start === story.counter.end) errors.push('숫자판의 시작과 끝을 다르게 넣어 주세요.')
  if (!note(story.counter.source) && !assumed(story.counter.label)) errors.push('숫자판에 출처 메모나 (가정)을 넣어 주세요.')
  const provenance = note(story.counter.source)
  for (const [i, beat] of story.beats.entries()) {
    const end = story.beats[i + 1]?.t ?? seconds
    if (!shots.has(beat.setShot)) errors.push(`${i + 1}번째 장면 이름을 목록에서 골라 주세요.`)
    if (beat.t >= seconds || end - beat.t < 2 - 1e-7 || end - beat.t > 3 + 1e-7) errors.push(`${i + 1}번째 자막은 2~3초 동안 보여 주세요.`)
    if (!beat.caption.trim()) errors.push(`${i + 1}번째 자막에 문구를 넣어 주세요.`)
    if (numbered(beat.caption) && !provenance && !assumed(beat.caption)) errors.push(`${i + 1}번째 숫자 문구에 출처 메모나 (가정)을 넣어 주세요.`)
    if (i === 0 && beat.counterValue !== undefined && beat.counterValue !== story.counter.start) errors.push('0초 숫자는 숫자판의 시작값과 같아야 합니다.')
  }
  if (story.reversal.at < seconds * .8 || story.reversal.at >= seconds ||
    !story.beats.some(({ t, setShot, caption }) => t === story.reversal.at && setShot.endsWith('/reversal') && caption === story.reversal.text)) {
    errors.push('마지막 20% 구간에 반전 장면과 반전 문구를 넣어 주세요.')
  }
  if (story.beats.at(-1)?.caption !== story.ending) errors.push('마지막 자막에 끝 질문을 넣어 주세요.')
  for (const text of [story.reversal.text, story.ending]) {
    if (numbered(text) && !provenance && !assumed(text)) errors.push('숫자 문구에 출처 메모나 (가정)을 넣어 주세요.')
  }
  return [...new Set(errors)]
}

export function defaultCounter(input: WhatifStoryInput): WhatifCounter {
  if (typeof input.counter === 'object') {
    const counter = structuredClone(input.counter)
    if (!note(counter.source) && !assumed(counter.label)) counter.label = `${counter.label.slice(0, 75)} (가정)`
    return counter
  }
  return input.counter === 'survivors'
    ? { label: '남은 사람 (가정)', unit: '명', start: 100, end: 1, curve: 'ease-out' }
    : { label: '남은 시간 (가정)', unit: '초', start: input.seconds, end: 0, curve: 'linear' }
}

