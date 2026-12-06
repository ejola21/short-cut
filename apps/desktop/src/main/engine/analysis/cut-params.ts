export const analysisParams = {
  silenceDb: -35,
  silenceMinSec: 0.25,
  rmsWindowSec: 0.02,
  chunkMaxSec: 12,
  quietPercentile: 0.2,
  quietMarginDb: 6,
  minCorrectedWordSec: 0.05,
} as const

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
