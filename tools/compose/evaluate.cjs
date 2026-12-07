const { performance } = require('node:perf_hooks')
const { join } = require('node:path')
const fixtures = require('./fixtures.json')
const catalog = require('../../packages/scenes/dist/catalog.json')
const template = require('../../packages/scenes/card/templates/tpl.today-expression.json')
const engine = (file) => require(join(__dirname, '../../apps/desktop/src/main/engine/compose', file))
const { makeProviders } = engine('settings.ts')
const { composePrompt, extractJsonObject } = engine('rules.ts')
const { composeReelByRules, composeDeckByRules } = engine('rules-composer.ts')
const { validateComposition } = engine('compose-job.ts')

const context = () => ({ signal: AbortSignal.timeout(95_000), trackChild: () => () => {} })
const runtime = makeProviders({}, { get: async () => undefined }, true)

async function evaluate(id, entries, complete) {
  let valid = 0, conforms = 0, inputTokens = 0, outputTokens = 0, violations = 0
  const started = performance.now()
  let next = 0
  const byRule = {}
  const failures = { response: [], parsing: [], validation: [] }
  await Promise.all(Array.from({ length: complete ? 3 : 1 }, async () => {
    while (next < entries.length) {
      const input = entries[next++]
      let phase = complete ? 'response' : 'validation'
      try {
        let raw = input.target === 'reel' ? composeReelByRules(input, catalog) : composeDeckByRules(input, template)
        if (complete) {
          const { system, user } = composePrompt(catalog, input)
          const result = await complete({ system, user, maxOutputTokens: 8000, tier: 'fast' }, context())
          inputTokens += result.usage?.input ?? 0
          outputTokens += result.usage?.output ?? 0
          phase = 'parsing'
          raw = extractJsonObject(result.text)
        }
        phase = 'validation'
        const { findings } = validateComposition(raw, catalog, input, input.hasTrack)
        valid++
        violations += findings.length
        if (!findings.length) conforms++
        for (const { code } of findings) byRule[code] = (byRule[code] ?? 0) + 1
      } catch {
        failures[phase].push(`${input.target}/${input.id}`)
      }
    }
  }))
  return { id, total: entries.length, valid, conforms, violations, averageViolations: valid ? violations / valid : null, failures, byRule, inputTokens, outputTokens, wallMs: Math.round(performance.now() - started) }
}

async function main() {
  const inputs = [...fixtures, ...fixtures.map((input) => ({ ...input, target: 'cardnews' }))]
  const baseline = await evaluate('rules', inputs)
  console.log(JSON.stringify(baseline))
  if (process.argv.includes('--rules-only')) return
  for (const provider of runtime.providers) {
    const status = await provider.detect()
    if (!status.available) { console.log(JSON.stringify({ id: provider.id, ...status })); continue }
    const model = runtime.model(provider.id, 'fast')
    try {
      const probe = await provider.complete({ system: 'JSON 객체 하나를 반환하세요.', user: '{"ready":true}', maxOutputTokens: 200, tier: 'fast' }, context())
      if (extractJsonObject(probe.text).ready !== true) throw new Error()
    } catch (error) {
      console.log(JSON.stringify({ id: provider.id, ...status, model, usable: false, error: error.code ?? 'probe' }))
      continue
    }
    console.log(JSON.stringify({ id: provider.id, ...status, model, usable: true }))
    console.log(JSON.stringify(await evaluate(provider.id, inputs, provider.complete)))
  }
}
main().catch(() => { console.error('구성 평가를 마치지 못했어요.'); process.exitCode = 1 })
