export const analysisParams = {
  silenceDb: -35,
  silenceMinSec: 0.25,
  rmsWindowSec: 0.02,
  chunkMaxSec: 12,
  minChunkSec: 1.5,
  chunkMergeGapSec: 0.6,
  quietPercentile: 0.2,
  quietMarginDb: 6,
  minCorrectedWordSec: 0.05,
  quietWordRatio: 0.7,
  quietWordProbability: 0.5,
  signoffProbability: 0.6,
  signoffTailSec: 1.5,
} as const

export const whisperSignoffs = [
  /^(?:[A-Z]{2,5}|[가-힣]{2,8}) 뉴스 [가-힣]{2,5}입니다$/iu,
  /^시청해 ?주셔서 감사합니다$/u,
  /^구독과 좋아요$/u,
  /^다음 영상에서 만나요$/u,
]

export const cutDefaults = {
  longSilenceSec: 0.6,
  silencePadSec: 0.2,
  leadPadSec: 0.3,
  trailPadSec: 0.5,
  fillerMaxSec: 0.6,
  fillers: ['어', '음', '아', '그', '저', '에', '으'],
  retakeLookahead: 3,
  retakeWindowSec: 10,
  retakeSimilarity: 0.8,
  retakeMaxRatio: 0.8,
  retakeSignals: ['다시', '잠깐만', '컷'],
  minKeepSec: 0.25,
}

export type CutParams = typeof cutDefaults
export const cutParamSchema = {
  type: 'object', additionalProperties: false,
  properties: Object.fromEntries(Object.entries(cutDefaults).map(([name, value]) => [
    name,
    Array.isArray(value) ? { type: 'array', items: { type: 'string', minLength: 1 }, uniqueItems: true } :
      { type: name === 'retakeLookahead' ? 'integer' : 'number', minimum: 0, ...((name === 'retakeSimilarity' || name === 'retakeMaxRatio') && { maximum: 1 }) },
  ])),
}
