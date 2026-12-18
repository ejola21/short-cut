import type { Plan, SceneCatalog } from '@short-cut/schema'
import type { GraphicSelection } from '../../../shared/workflow.ts'
import { invalidInput } from '../errors.ts'
import type { NativeTools, ToolContext } from '../native-tools.ts'
import { ajv } from '../validation.ts'

type Input = { scenes: GraphicSelection[]; background?: string; sfx?: boolean }
const checkInput = ajv.compile<Input>({
  type: 'object', additionalProperties: false, required: ['scenes'], properties: {
    scenes: { type: 'array', minItems: 2, maxItems: 8, items: {
      type: 'object', additionalProperties: false, required: ['id'], properties: {
        id: { type: 'string', pattern: '^[Mm][0-9]{1,3}$' },
        texts: { type: 'object', maxProperties: 30, additionalProperties: { type: 'string', maxLength: 250 } },
      },
    } },
    background: { type: 'string', pattern: '^#[0-9a-fA-F]{6}$' }, sfx: { type: 'boolean' },
  },
})

const motionScenes = (catalog: SceneCatalog) => catalog.scenes.filter(({ id, category }) =>
  category === 'motion' && /^motion\.m\d{2,3}$/u.test(id))
const durationFrames = (duration?: number | 'end' | null) => Math.round((duration === 'end' ? 3 : duration ?? 0) * 30)

export function buildGraphicPlan(raw: unknown, catalog: SceneCatalog): Plan {
  if (!checkInput(raw)) throw invalidInput('장면을 두 개에서 여덟 개까지 골라 주세요.')
  const entries = new Map(motionScenes(catalog).map((scene) => [scene.legacyId, scene]))
  let frames = 0
  const items = raw.scenes.map(({ id, texts }, index) => {
    const scene = entries.get(`M${String(Number(id.slice(1))).padStart(2, '0')}`)
    if (!scene?.defaultDuration) throw invalidInput(`장면 번호 ${id}을 확인해 주세요.`)
    if (Object.keys(texts ?? {}).some((key) => !scene.textSlots.includes(key))) throw invalidInput('고칠 글자 칸을 확인해 주세요.')
    const properties = scene.options.properties as Record<string, { default?: unknown }>
    const params = Object.fromEntries(scene.textSlots.map((key) => [key, texts?.[key] ?? properties[key]?.default ?? '']))
    const start = frames / 30
    frames += durationFrames(scene.defaultDuration)
    return { id: `motion-${index + 1}`, sceneId: scene.id, start, end: frames / 30, layer: 'front' as const, params }
  })
  return { schemaVersion: 1, kind: 'reel', source: { kind: 'graphic', background: raw.background ?? '#0B0B0D', durationSec: frames / 30 },
    output: { width: 1080, height: 1920, fps: 30 }, seed: 0, sfx: raw.sfx ?? true, items }
}

export function checkGraphicPlan(plan: Plan, catalog: SceneCatalog) {
  if (plan.source.kind === 'analysis' || plan.source.kind === 'overseas') return
  if (plan.items.some(({ sceneId }) => sceneId.startsWith('three.'))) {
    const scenes = new Map(catalog.scenes.map((scene) => [scene.id, scene]))
    if (!plan.items.length || plan.items.some(({ sceneId, start, end, layer }) => {
      const scene = scenes.get(sceneId)
      return !scene || !['three', 'overlay', 'camera', 'grade'].includes(scene.kind) || layer === 'behind' ||
        start >= end || end > plan.source.durationSec
    })) throw invalidInput('3D 장면의 종류와 시간을 확인해 주세요.')
    return
  }
  const scenes = new Map(motionScenes(catalog).map((scene) => [scene.id, scene.defaultDuration]))
  let frames = 0
  const incorrect = plan.items.some(({ sceneId, start, end, layer }) => {
    const length = durationFrames(scenes.get(sceneId))
    const correct = length > 0 && layer !== 'behind' && Math.abs(start - frames / 30) < 1e-7 &&
      Math.abs(end - (frames + length) / 30) < 1e-7
    frames += length
    return !correct
  })
  if (incorrect || plan.items.length < 2 || plan.items.length > 8 || plan.output.fps !== 30 ||
      Math.abs(plan.source.durationSec - frames / 30) >= 1e-7) {
    throw invalidInput('장면을 두 개에서 여덟 개까지 골라 순서대로 놓아 주세요.')
  }
}

export async function createGraphicBase(tools: NativeTools, source: Exclude<Plan['source'], { kind: 'analysis' | 'overseas' }>, file: string, ctx: ToolContext) {
  const color = `0x${(source.kind === 'graphic' ? source.background : '#000000').slice(1)}`
  await tools.ffmpeg(['-nostdin', '-y', '-v', 'error', '-f', 'lavfi', '-i', `color=c=${color}:s=1080x1920:r=30`,
    '-f', 'lavfi', '-i', 'anullsrc=r=48000:cl=stereo', '-t', source.durationSec.toFixed(9), '-c:v', 'mpeg4', '-q:v', '15',
    '-pix_fmt', 'yuv420p', '-c:a', 'aac', file], ctx)
}
