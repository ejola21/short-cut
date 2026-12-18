// Run with Node >=22.13 and --experimental-strip-types. Uses the app's provider implementation.
import { createRequire } from 'node:module'
import { readFile } from 'node:fs/promises'
const require = createRequire(import.meta.url)
const { makeProviders } = require('../../apps/desktop/src/main/engine/compose/settings.ts')
const { generateWhatif } = require('../../apps/desktop/src/main/engine/compose/whatif-job.ts')
const { validatePlan } = require('../../apps/desktop/src/main/engine/render/validate-plan.ts')
const catalog = JSON.parse(await readFile(new URL('../../packages/scenes/dist/catalog.json', import.meta.url)))
const topics = JSON.parse(await readFile(new URL('./whatif-topics.json', import.meta.url)))
const arg = (key) => process.argv.find((part) => part.startsWith(`--${key}=`))?.slice(key.length + 3)
const id = arg('provider') ?? 'anthropic-api'
if (!['anthropic-api', 'openai-api', 'claude-cli', 'codex-cli', 'rules'].includes(id)) throw Error('공급자 이름을 확인해 주세요.')
const cliAllowed = process.argv.includes('--allow-cli')
if (id.endsWith('-cli') && !cliAllowed) throw Error('CLI 평가는 --allow-cli를 명시해 주세요. 출시 빌드 설정과 별개인 로컬 평가입니다.')
const model = arg('model')
const config = makeProviders({ providers: { priority: [id], ...(model && { models: { [id]: { fast: model } } }) } }, {
  get: async (provider) => provider === 'anthropic-api' ? process.env.ANTHROPIC_API_KEY : process.env.OPENAI_API_KEY,
}, cliAllowed)
config.priority = id === 'rules' ? [] : [id]
let failed = false
for (const input of topics) {
  const result = await generateWhatif(input, catalog, config, { signal: AbortSignal.timeout(180_000), trackChild: () => () => {} })
  const { plan, warnings } = validatePlan(result.plan, catalog, { durationSec: input.seconds, transcript: false, track: false, mask: false })
  const passed = warnings.length === 0 && (id === 'rules' || !result.log.fallback)
  failed ||= !passed
  console.log(JSON.stringify({ question: input.question, passed, ...result.log, beats: result.story.beats.length, segments: plan.items.length, warnings }))
}
if (failed) process.exitCode = 1
