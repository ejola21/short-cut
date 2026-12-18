import type { CutList, Deck, Job, Jumpcut, Plan, PlanTheme, Transcript } from '@short-cut/schema'
export type ReframeDecision = { applied: boolean; reason: 'disabled' | 'portrait' | 'landscape' | 'close_face' }

export type GuideState = {
  kind: 'reel' | 'cardnews' | 'graphic' | 'whatif'
  step: number
  choices: { cut: boolean; auto: boolean; position: 'auto' | 'bottom' | 'top'; full: boolean; jumpcut?: Jumpcut }
  topic: string
  keyword: string
  template: string
  jobs: Partial<Record<'analysis' | 'recut' | 'reframe' | 'compose' | 'stills' | 'video' | 'render' | 'cards', Job['id']>>
  planId?: string
  deckId?: string
}
export type AnalysisSummary = { transcript?: Transcript; cuts?: CutList; steps?: unknown; reframe?: ReframeDecision }
export type PlanSnapshot = { id: string; plan: Plan }
export type GraphicSelection = { id: string; texts?: Record<string, string> }
export type DeckSnapshot = { id: string; deck: Deck }
export type Settings = { outputDir: string; fps: 30 | 60; look: NonNullable<PlanTheme['preset']>; sfx: boolean;
  voiceProvider?: 'builtin' | 'alibaba';
  accent?: string | null; showRelease020?: boolean;
  model: 'medium' | 'small'; consentAt: string | null; priority: string[] }
export type ProviderStatus = { id: string; status: 'ready' | 'missing' | 'login' | 'key' | 'disabled' | 'checking'; masked?: string; unreadable?: boolean }

export const userFontIds = ['jalnan', 'giants', 'one-mobile-pop'] as const
export type UserFontId = typeof userFontIds[number]
export type UserFontState = { files: Partial<Record<UserFontId, string>>; key: string }
export type UserFontChange = { state: UserFontState; error?: 'invalid' | 'missing' | 'storage'; missing?: string[] }

export type SetupStatus = {
  phase: 'path' | 'missing' | 'downloading' | 'paused' | 'checking' | 'ready' | 'failed'
  model: Settings['model']
  bytes: number
  total: number
  remaining?: number
  error?: 'space' | 'hash' | 'network' | 'tools' | 'path'
  checks?: { selftestMs: number; analyzeMs: number }
}

export type UpdateStatus = {
  phase: 'disabled' | 'idle' | 'checking' | 'current' | 'downloading' | 'ready' | 'installing' | 'failed' | 'busy'
  version?: string
  percent?: number
  code?: string | number
}
