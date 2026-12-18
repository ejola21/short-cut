export type Ulid = string
export type Timestamp = string
export type JobType = 'narrate' | 'rights-check' | 'overseas-script' | 'analyze' | 'whatif-topics' | 'whatif-story' | 'compose' | 'preview' | 'render' | 'cardnews' | 'selftest'
export type JobStatus = 'working' | 'input_required' | 'completed' | 'failed' | 'cancelled'
export type RuntimeStatus = 'ready' | 'missing' | 'installing'

export interface Health {
  apiVersion: 'v1'
  engineVersion: string
  runtime: {
    tools: { ffmpeg: RuntimeStatus; whisper: RuntimeStatus }
    models: { whisperSmall: RuntimeStatus; whisperMedium: RuntimeStatus }
  }
}

export interface ProjectCreate {
  kind: 'reel' | 'cardnews'
  title?: string
  sourcePath?: string
  flow?: 'overseas'
}

export interface Project extends ProjectCreate {
  id: Ulid
  title: string
  createdAt: Timestamp
  updatedAt: Timestamp
}

export interface Artifact {
  kind: 'video' | 'image' | 'json' | 'text' | 'audio'
  path: string
  bytes: number
  label: string
  /** Timeline position for a still in a preview contact sheet. */
  timeSec?: number
}

export interface JobStart {
  projectId: Ulid
  type: JobType
  input: Record<string, unknown>
}

export interface ErrorBody {
  error: { code: string; message: string; retryable: boolean }
}

export interface Job extends JobStart {
  id: Ulid
  status: JobStatus
  progress: { stage: string; percent: number | null; message: string }
  createdAt: Timestamp
  updatedAt: Timestamp
  error?: ErrorBody['error']
  question?: { prompt: string; schema: Record<string, unknown> }
  timings?: Record<string, number>
  whatifChecks?: { integratedLufs: number; truePeakDbtp: number; silence: boolean }
  fontKey?: string
  warnings?: string[]
  artifacts?: Artifact[]
  exportPath?: string
  planId?: Ulid
  deckId?: Ulid
  overseasScript?: OverseasScript
  rightsCheck?: RightsCheckResult
  topics?: WhatifTopic[]
  captions?: string[]
}

export interface JobResult extends Partial<RightsCheckResult> {
  overseasScript?: OverseasScript
  whatifChecks?: { integratedLufs: number; truePeakDbtp: number; silence: boolean }
  artifacts: Artifact[]
  planId?: Ulid
  deckId?: Ulid
  topics?: WhatifTopic[]
  captions?: string[]
  warnings?: string[]
}

export interface TranscriptWord {
  start: number
  end: number
  text: string
  p: number
}

export type TranscriptLanguage = 'ko' | 'en' | 'ja'

export interface TranscriptSegment {
  id: string
  language: TranscriptLanguage
  start: number
  end: number
  text: string
  words: TranscriptWord[]
}

export interface Transcript {
  schemaVersion: 1
  language: TranscriptLanguage
  model: 'small' | 'medium'
  durationSec: number
  segments: TranscriptSegment[]
}

export interface CutSpan {
  start: number
  end: number
}

export type CutReason = 'retake' | 'filler' | 'silence' | 'lead_trail' | 'manual'

export interface CutList {
  schemaVersion: 1
  sourceDurationSec: number
  keeps: CutSpan[]
  cuts: (CutSpan & { reason: CutReason; detail: string })[]
  params: Record<string, unknown>
  outputDurationSec: number
}

export interface FaceBox {
  cx: number
  cy: number
  w: number
  h: number
  score: number
}

export interface Track {
  schemaVersion: 1
  fps: number
  analysisWidth: 540
  frames: { t: number; face: FaceBox | null }[]
}

export type SceneLayer = 'front' | 'behind'
export type SceneNeed = 'transcript' | 'track' | 'stills'
export type BehindMask = 'person' | 'head'
export interface StillRequest {
  at?: 'start' | 'end' | number
  count?: number
  spread?: number
  crop?: 'face'
}
export type SceneSfx = SceneSoundCue[] | { reelycut: string; fixed?: SceneSoundCue[] }
export type ScenePreset = { id: string; name?: string; still?: string; sfx?: SceneSfx; layer?: SceneLayer; behindMask?: BehindMask;
  layout?: false; defaultDuration?: number | 'end'; needs?: SceneNeed[]; stills?: StillRequest[] } & (
  { legacyId: string; options: Record<string, unknown>; params?: never } |
  { legacyId?: never; options?: never; params: Record<string, unknown> }
)
export interface GradeFilter {
  name: string
  args: Record<string, number | string>
}
export interface GradeSettings {
  filters: GradeFilter[]
  fadeIn?: number
  fadeOut?: number
  keys?: { t: number; filter: number | 'region'; values: Record<string, number> }[]
  region?: { type: 'wipe'; angle: number; from: number; to: number; outside?: boolean } |
    { type: 'rect'; x: number; y: number; w: number; h: number } |
    { type: 'face-band'; halfHeight: number; feather: number } |
    { type: 'face-circle'; speed: number; radius: number; feather: number }
}
export interface SceneCompanion {
  sceneId: string
  presetId?: string
  params?: Record<string, unknown>
  layer?: SceneLayer
  behindMask?: BehindMask
  start?: number
  end?: number
  inherit?: string[]
  when?: Record<string, string>
}
export interface SceneSoundCue {
  at: 'start' | 'end' | number
  sound: string
  gain?: number
  when?: { param: string; equals: string }
}
export interface SceneCatalogEntry {
  schemaVersion: 1
  id: string
  name: string
  description?: string
  kind: 'overlay' | 'camera' | 'grade' | 'card' | 'three'
  category: string
  legacyId?: string
  group?: string
  uses: ('hook' | 'body' | 'proof' | 'cta' | 'any')[]
  defaultDuration: number | 'end' | null
  needs: SceneNeed[]
  layerHint: SceneLayer
  behindMask?: BehindMask
  speed?: 'fast'
  stills?: StillRequest[]
  companions?: SceneCompanion[]
  textSlots: string[]
  stillFallback?: 'broll'
  options: Record<string, unknown>
  license: string
  directory: string
  module: string
  css?: string
  sfx?: SceneSfx
  layout?: { preferredHeight: number; minScale: number; behindPosition?: 'top'; bandOrder?: ['top', 'bottom'] | ['bottom', 'top']; when?: Record<string, string>
    fitPreferredBand?: boolean; frontPreferredHeight?: number }
  fixedTextBand?: { bottomParam: string }
  filterNames?: string[]
  size?: [1080, 1350]
  summaryKey?: string
  sample?: Plan
  sampleAt?: number
  presets?: ScenePreset[]
  preview?: { still: string; motion?: string }
}
export interface SceneCatalog {
  schemaVersion: 1
  looks: { id: NonNullable<PlanTheme['preset']>; name: string; surface?: string; accent?: string; accentOnSurface?: string }[]
  scenes: SceneCatalogEntry[]
  sounds?: { id: string; label: string; group: 'original' | 'reelycut' }[]
  templates?: CardTemplate[]
  compose?: ComposeCandidate[]
  sets?: SceneSet[]
  releaseCounts?: { motion: number; effects: number; sets: number; looks: number; templates: number; sounds: number }
}

export interface SceneSet {
  id: string
  name: string
  description: string
  baseDurationSec: number
  items: { legacyId?: string; sceneId?: string; start: number; end: number; params: Record<string, unknown> }[]
}

export type ComposeBeat = 'hook' | 'expression' | 'example' | 'compare' | 'number' | 'list' | 'emphasis' | 'cta'
export type ComposeCandidate = {
  ref: string
  beats: ComposeBeat[]
} & ({
  tier: 'excluded'
  reason: string
} | {
  tier: 'auto' | 'conditional'
  line: string
  maxLen: Record<string, number>
  limit: number
  when?: { track?: boolean; stills?: boolean; numbers?: boolean; keywords?: string[] }
  hookAssist?: boolean
  rulesFill?: string
  numberSlots?: string[]
})

export interface CardTemplate {
  id: string
  name: string
  description?: string
  path: string
  legacyId?: string
  group?: string
  thumbnail?: string
  deck?: Deck
}

export interface CardGallery {
  layout: string
  palette: string
  handle: string
}

export interface DeckSlide {
  id: string
  cardId: string
  params: Record<string, unknown>
}

export interface Deck {
  schemaVersion: 1
  kind: 'cardnews'
  title: string
  description?: string
  theme?: PlanTheme
  keyword?: string
  legacyId?: string
  group?: string
  gallery?: CardGallery
  slides: DeckSlide[]
  caption?: { lines?: string[]; hashtags?: string[] }
}

export interface PlanItem {
  id: string
  sceneId: string
  start: number
  end: number
  layer?: SceneLayer
  behindMask?: BehindMask
  speed?: 'fast'
  stills?: StillRequest[]
  presetId?: string
  params: Record<string, unknown>
}
export type ThemeFont = 'Pretendard' | 'Black Han Sans' | 'LINE Seed Sans KR' | 'SUIT'
export interface PlanTheme {
  preset?: 'clean' | 'bold' | 'friendly' | 'mono' | 'plain-mono' | 'warm' | 'navy' | 'fast-open' | 'calm-open' | 'typewriter'
  overrides?: Partial<{
    fontBody: ThemeFont; fontDisplay: ThemeFont; text: string; textOnVideo: string; accent: string
    surface: string; surfaceOpacity: number; stroke: string; radius: number
  }>
}
export type Jumpcut = 'none' | 'light' | 'strong'
export interface Plan {
  schemaVersion: 1
  kind: 'reel'
  output: { width: number; height: number; fps: 30 | 60 }
  source: { kind: 'analysis'; path: string; durationSec: number } |
    { kind: 'graphic'; background: string; durationSec: number } |
    { kind: 'whatif'; durationSec: number } |
    { kind: 'overseas'; path: string; durationSec: number }
  overseas?: { rights: Rights } & Partial<OverseasPlan>
  whatif?: WhatifStory
  seed: number
  theme?: PlanTheme
  sfx?: boolean
  jumpcut?: Jumpcut
  items: PlanItem[]
}

export interface WhatifCounter {
  label: string
  unit: string
  start: number
  end: number
  curve: 'linear' | 'ease-in' | 'ease-out'
  source?: string
}
export interface WhatifBeat {
  t: number
  setShot: string
  caption: string
  centerTitle?: string
  sfx?: string
  counterValue?: number
}
export interface WhatifStory {
  set: string
  question: string
  counter: WhatifCounter
  beats: WhatifBeat[]
  reversal: { at: number; kind: string; text: string }
  ending: string
}
export interface WhatifStoryInput {
  provider?: 'auto' | 'rules'
  question: string
  firstSet: string
  seconds: 45 | 60 | 75
  counter?: 'survivors' | 'countdown' | WhatifCounter
}

export interface WhatifTopic {
  question: string
  set: string
  counter: string
  twist: string
}

export interface WhatifTopicsInput {
  provider?: 'auto' | 'rules'
  draft?: string
  recent?: string[]
}

export interface Rights {
  url: string
  license: 'CC BY' | 'own'
  author: string
  title: string
  checkedAt: string
  method: string
  durationSec?: number
  channelUrl?: string
  note?: string
}
export interface RightsCheckResult {
  source?: Pick<Rights, 'url' | 'author' | 'title' | 'durationSec' | 'channelUrl'>
  allowed: boolean
  license: 'CC BY' | 'own' | null
  reason: string
  rights?: Rights
}

export type OverseasTemplate = 'daesa' | 'banung' | 'haeseol' | 'haeseol_daesa'
export interface OverseasLine {
  id: string
  t0: number
  t1: number
  lang: TranscriptLanguage | 'other'
  original: string
  who: string
  ko: string
  emphasis?: { text: string; d: number; sfx?: string }
}
export interface OverseasScript {
  template: OverseasTemplate
  titleBand: [string, string] | []
  lines: OverseasLine[]
  narration: { t: number; text: string; voice: string; audio?: string }[]
}

/** All input times refer to source seconds (AD-97). */
export interface OverseasPlan extends OverseasScript {
  rights: Rights
  keep: [number, number, number?][]
  bgm: 'none' | 'hon_bgm_1' | 'hon_bgm_2' | 'hon_bgm_3'
  layout: 'full' | 'square' | 'tall1350'
  speakers?: Record<string, string>
  titleSec?: number
  boxAll?: boolean
  cropX?: number
  cropY?: number
  orig?: 'on' | 'off'
  bgmLufs?: number
  origLufs?: number
  duck?: number
  sfx?: { t: number; name: string }[]
  zoom?: { t0: number; t1: number; k?: number; x?: number; y?: number }[]
}
