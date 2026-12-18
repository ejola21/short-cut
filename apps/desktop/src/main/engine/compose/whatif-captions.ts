import type { WhatifStory } from '@short-cut/schema'
import { whatifCaptions } from '../../../shared/whatif-delivery.ts'
import type { ProviderConfiguration } from './compose-job.ts'
import type { ProviderContext } from './providers.ts'
import { selectWhatifProvider } from './whatif-job.ts'

export async function generateWhatifCaptions(story: WhatifStory, config: ProviderConfiguration | undefined, context: ProviderContext) {
  const fallback = whatifCaptions(story)
  if (!config) return fallback
  const signal = AbortSignal.any([context.signal, AbortSignal.timeout(10_000)])
  try {
    const { selected } = await selectWhatifProvider(config, { ...context, signal })
    if (!selected) return fallback
    const response = await selected.complete({ system: `한국어 영상 소개 글 후보 3개를 JSON 문자열 배열로 쓰세요.
각 글은 제공된 이야기만 바탕으로 쓰고 새 사실이나 숫자를 더하지 마세요. 숫자가 가정이면 (가정)이라고 쓰세요.
각 후보에 이야기에서 가져온 숫자 하나를 넣으세요. 서로 다른 도입 문구, 댓글로 다음 주제 받기, 태그 3개를 넣고 마지막 줄은 ending을 글자 그대로 쓰세요.
다른 사람이나 회사의 출처 표기를 덧붙이지 마세요.`, user: JSON.stringify(story), tier: 'fast', maxOutputTokens: 1800 }, { ...context, signal })
    const captions: unknown = JSON.parse(response.text)
    if (Array.isArray(captions) && captions.length === 3 && captions.every((text) => typeof text === 'string' &&
      text.length <= 1200 && text.trim().endsWith(story.ending) &&
      (story.counter.source || text.includes('(가정)')))) return captions as string[]
  } catch { context.signal.throwIfAborted() }
  return fallback
}
