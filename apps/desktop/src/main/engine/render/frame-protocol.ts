import type { SceneLayer, Track, Transcript } from '@short-cut/schema'
import type { CompositorPlan } from '../../electron/render/compositor.ts'

export type FrameSetup = { plan: CompositorPlan; transcript?: Transcript; track?: Track }
export type FrameCommand =
  | { id: number; type: 'setup'; data: FrameSetup }
  | { id: number; type: 'capture'; data: { frame: number; time: number; layer: SceneLayer } }

export type FrameResponse =
  | { id: number; ok: true; warnings?: string[]; hasBehind?: boolean; frame?: number; retries?: number; rss?: number }
  | { id: number; ok: false; error: { code: string; message: string; retryable: boolean } }
