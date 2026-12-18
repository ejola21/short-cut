import type { Lane } from '../handlers.ts'

export type WorkerMode = 'cpu' | 'gpu'
type ScenePlan = { items: { sceneId: string }[] }

// Catalog IDs use category.name; directory paths use category/name.
export function renderLane(plan: ScenePlan): Extract<Lane, 'render' | 'gpu'> {
  return plan.items.some(({ sceneId }) => /^three[./]/u.test(sceneId)) ? 'gpu' : 'render'
}

export function workerMode(args: string[]): WorkerMode | undefined {
  if (args.includes('--shortcut-render-worker=gpu')) return 'gpu'
  if (args.includes('--shortcut-render-worker')) return 'cpu'
  return undefined
}

export function workerFlags(mode: WorkerMode): string[] {
  return mode === 'gpu' ? ['--shortcut-render-worker=gpu'] : ['--shortcut-render-worker', '--disable-gpu']
}
