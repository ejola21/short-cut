// Run with Node >=22.13 and --experimental-strip-types. Uses the app's provider implementation.
import { createRequire } from 'node:module'
import { readFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
const require = createRequire(import.meta.url)
const { makeProviders } = require('../../apps/desktop/src/main/engine/compose/settings.ts')
const { generateWhatifTopics, loadTopicLists, validTopic, normalizeTopic } = require('../../apps/desktop/src/main/engine/compose/whatif-topics.ts')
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
const topicMode = process.argv.includes('--topics')
const lists = topicMode ? await loadTopicLists(catalog, fileURLToPath(new URL('../../packages/scenes/dist/', import.meta.url))) : []
for (const input of topics) {
  if (topicMode) {
    const request = { draft: input.question, recent: topics.filter((other) => other !== input).map(({ question }) => question) }
    const result = await generateWhatifTopics(request, catalog, lists, config, { signal: AbortSignal.timeout(180_000), trackChild: () => () => {} })
    const excluded = new Set([request.draft, ...request.recent].map(normalizeTopic))
    const passed = result.topics.length === 5 && result.topics.every((topic) => {
      if (!validTopic(topic, catalog, excluded)) return false
      excluded.add(normalizeTopic(topic.question))
      return true
    }) && (id === 'rules' || !result.log.fallback)
    failed ||= !passed
    console.log(JSON.stringify({ mode: 'topics', passed, ...result.log, topics: result.topics }))
    continue
  }
  const result = await generateWhatif(input, catalog, config, { signal: AbortSignal.timeout(180_000), trackChild: () => () => {} })
  const { plan, warnings } = validatePlan(result.plan, catalog, { durationSec: input.seconds, transcript: false, track: false, mask: false })
  const passed = warnings.length === 0 && (id === 'rules' || !result.log.fallback)
  failed ||= !passed
  console.log(JSON.stringify({ question: input.question, passed, ...result.log, beats: result.story.beats.length, segments: plan.items.length, warnings }))
}
if (failed) process.exitCode = 1
