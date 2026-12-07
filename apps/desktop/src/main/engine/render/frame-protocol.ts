import type { SceneLayer, Track, Transcript } from '@short-cut/schema'
import type { CompositorPlan } from '../../electron/render/compositor.ts'

export type RenderLayer = SceneLayer | 'head'
export type FrameSetup = { plan: CompositorPlan; transcript?: Transcript; track?: Track }
export type FrameRequest =
  | { type: 'setup'; data: FrameSetup }
  | { type: 'capture'; data: { frame: number; time: number; layer: RenderLayer; png?: string } }
  | { type: 'sheet'; data: { files: string[]; output: string } }
export type FrameCommand = FrameRequest & { id: number }

export type FrameResponse =
  | { id: number; ok: true; warnings?: string[]; hasBehind?: boolean; hasHead?: boolean; frame?: number; retries?: number; rss?: number }
  | { id: number; ok: false; error: { code: string; message: string; retryable: boolean } }
