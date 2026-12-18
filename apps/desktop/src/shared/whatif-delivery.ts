import type { Plan, WhatifStory } from '@short-cut/schema'

export type WhatifChecks = { integratedLufs: number; truePeakDbtp: number; silence: boolean }
export function whatifCaptions(story: WhatifStory) {
  const number = `${story.counter.start.toLocaleString('ko-KR')}${story.counter.unit}`
  const fact = story.counter.source ? `숫자 출처: ${story.counter.source}` : '이 영상의 숫자는 가정입니다.'
  return [
    `${story.question}\n${story.counter.label} ${number}에서 시작한 이야기.`,
    `${story.reversal.text}\n${story.counter.label} ${number}. ${story.question}`,
    `${story.counter.label} ${number}. 당신이 그 자리에 있다면?\n${story.question}`,
  ].map((intro) => `${intro}\n${fact}\n다음 주제는 댓글로 남겨 주세요.\n#만약에 #3D시뮬레이션 #쇼트컷\n${story.ending}`)
}
export function whatifVisualChecks(plan: Plan) {
  const story = plan.whatif
  return { title: Boolean(story && story.beats[0]?.t === 0 && story.beats[0]?.centerTitle === story.question),
    counter: Boolean(story && story.counter.start !== story.counter.end),
    // The bundled HUD paints white captions on an opaque black backing.
    contrast: plan.items.length > 0 && plan.items.every(({ sceneId }) => sceneId.startsWith('three.')) }
}
export function editWhatifBeat(story: WhatifStory, index: number, patch: Partial<WhatifStory['beats'][number]>) {
  const draft = structuredClone(story), previous = draft.beats[index]
  draft.beats[index] = { ...previous, ...patch }
  if (previous.t === draft.reversal.at) {
    draft.reversal.at = draft.beats[index].t
    draft.reversal.text = draft.beats[index].caption
  }
  if (index === draft.beats.length - 1) draft.ending = draft.beats[index].caption
  if (index === 0 && patch.centerTitle !== undefined) draft.question = patch.centerTitle
  return draft
}
