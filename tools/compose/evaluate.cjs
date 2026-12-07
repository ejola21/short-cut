const { performance } = require('node:perf_hooks')
const { join } = require('node:path')
const { isDeepStrictEqual } = require('node:util')
const fixtures = require('./fixtures.json')
const catalog = require('../../packages/scenes/dist/catalog.json')
const template = require('../../packages/scenes/card/templates/tpl.today-expression.json')
const engine = (file) => require(join(__dirname, '../../apps/desktop/src/main/engine', file))
const { makeProviders } = engine('compose/settings.ts')
const { composePrompt, extractJsonObject } = engine('compose/rules.ts')
const { composeReelByRules, composeDeckByRules } = engine('compose/rules-composer.ts')
const { validateComposition } = engine('compose/compose-job.ts')
const { requiredReelScene } = engine('compose/normalize.ts')
const { beatRanges, overlaps, scriptBeats } = engine('compose/beats.ts')
const { sceneKey, shortlist } = engine('compose/candidates.ts')
const { behindPlacementCandidates } = engine('render/behind-layout.ts')
const { fixedTextSpans, frameHeads, layoutForItem, occupiedBoxes, resolveLayouts } = engine('render/layout.ts')

const context = () => ({ signal: AbortSignal.timeout(95_000), trackChild: () => () => {} })
const runtime = makeProviders({}, { get: async () => undefined }, true)
const ruleOnly = process.argv.includes('--rules-only')
const trackedVariants = ['calm-open', 'fast-open']
const of = (values) => values.length ? values.reduce((sum, value) => sum + value, 0) / values.length : 0

function layoutWarnings(plan, input) {
  const fps = plan.output.fps ?? 30
  const face = { cx: .5, cy: .30 + .27 * 9 / 32, w: .27, h: .27 * 9 / 16 }
  const track = input.hasTrack ? { fps, frames: Array.from({ length: Math.ceil(input.duration * fps) }, () => ({ face })) } : undefined
  const head = frameHeads(track, fps, input.duration, plan.output, [])[0]
  let word = 0
  const transcript = { ...input, durationSec: input.duration, segments: input.lines.map((line) => {
    const tokens = line.text.split(/\s+/u)
    return { ...line, words: tokens.map((text, i) => ({
      index: word++, text, start: line.start + (line.end - line.start) * i / tokens.length,
      end: line.start + (line.end - line.start) * (i + 1) / tokens.length,
    })) }
  }) }
  transcript.words = transcript.segments.flatMap(({ words }) => words)
  const faces = frameHeads(track, fps, input.duration, plan.output, [])
  const { layouts, warnings } = resolveLayouts(plan, catalog, transcript, faces, fps)
  if (!head || !track) return warnings.length
  let behindWarnings = 0
  for (const item of plan.items) {
    const scene = catalog.scenes.find(({ id }) => id === item.sceneId)
    const size = layoutForItem(scene, item)
    if (item.layer !== 'behind' || !size) continue
    const topOnly = size.behindPosition === 'top' || (item.behindMask === 'head' && ['title', 'chart'].includes(scene.category)) ||
      ['title.pastel', 'title.article-cut'].includes(scene.id)
    const occupied = occupiedBoxes([...fixedTextSpans(plan, catalog), ...layouts.flatMap((spans) => spans ?? [])], item)
    const forehead = { ...head, y: face.cy - face.h / 2 }
    // Treat the candidate rectangle as synthetic ink and the fixed head rectangle as its mask.
    const visible = ({ box }) => {
      const width = Math.max(0, Math.min(box.x + box.width, head.x + head.width) - Math.max(box.x, head.x))
      const height = Math.max(0, Math.min(box.y + box.height, head.y + head.height) - Math.max(box.y, head.y))
      return 1 - width * height / (box.width * box.height)
    }
    if (!behindPlacementCandidates(head, forehead, size, topOnly, occupied).some((choice) => visible(choice) >= .7)) behindWarnings++
  }
  return warnings.length + behindWarnings
}

function reelMetrics(plan, input, codes) {
  const beats = scriptBeats(input.lines, input.duration)
  const selection = shortlist(catalog, beats, input)
  const items = plan.items.filter(({ id, sceneId }) => !id.includes('-companion-') && !sceneId.startsWith('caption.'))
  const other = items.filter(({ sceneId }) => !requiredReelScene(sceneId))
  const candidate = ({ sceneId, presetId }) => selection.allowed.get(sceneKey(sceneId, presetId))
  const ref = (item) => {
    const scene = catalog.scenes.find(({ id }) => id === item.sceneId)
    return candidate(item)?.ref ?? scene?.presets?.find(({ id }) => id === item.presetId)?.legacyId ?? scene?.legacyId ?? ''
  }
  const featured = ['number', 'list', 'compare']
  const targetLines = beats.filter(({ beats }) => featured.some((tag) => beats.includes(tag)))
  const covered = targetLines.filter((line) => items.some((item) => overlaps(item, line) &&
    (candidate(item)?.beats ?? (item.sceneId === 'expr.compare' ? ['compare'] : []))
      .some((tag) => featured.includes(tag) && line.beats.includes(tag)))).length
  const hooks = items.filter((item) => item.start <= .5 && /^(title\.|fx\.title)/u.test(item.sceneId) &&
    (candidate(item)?.beats.includes('hook') || catalog.scenes.find(({ id }) => id === item.sceneId)?.uses.includes('hook')))
  const hookText = String(hooks[0]?.params.text ?? hooks[0]?.params.title ?? '')
  return {
    captionTextOK: Number(!codes.includes('caption_copy')),
    conciseTextOK: Number(!codes.includes('long_effect_copy')),
    effectTextSizeOK: Number(!codes.includes('small_effect_text')),
    newAssetShare: other.length ? other.filter((item) => /^[RM]\d+$/u.test(ref(item))).length / other.length : 0,
    variety: items.length ? new Set(items.map(({ sceneId }) => sceneId)).size / items.length : 0,
    covered, target: targetLines.length,
    hookQuality: Number(!codes.includes('hook') && !codes.includes('hook_fast') && hooks.length === 1 && [...hookText].length <= 20),
    insertOK: Number(!codes.some((code) => code === 'full' || code.startsWith('insert_'))),
    motionEligible: featured.some((tag) => beatRanges(beats, tag).some(({ start, end }) => end - start >= 3 &&
      start < input.duration - 3 && end > 2.5 && Math.min(input.duration / 3, input.duration - 5.5) >= 3.3)),
    hasMotion: items.some(({ sceneId }) => sceneId.startsWith('motion.')),
    layoutWarnings: layoutWarnings(plan, input),
  }
}

async function evaluate(id, entries, complete) {
  let valid = 0, conforms = 0, inputTokens = 0, outputTokens = 0, violations = 0
  let deterministic = true
  const started = performance.now()
  let next = 0
  const byRule = {}, repairedByRule = {}
  const metrics = []
  const prompts = []
  const candidateChars = []
  const failureExamples = []
  const failures = { response: [], parsing: [], validation: [] }
  await Promise.all(Array.from({ length: complete ? 3 : 1 }, async () => {
    while (next < entries.length) {
      const input = entries[next++]
      const label = `${input.target}/${input.id}`
      let phase = complete ? 'response' : 'validation'
      try {
        const prompt = composePrompt(catalog, input)
        if (input.target === 'reel') prompts.push(prompt.system.length), candidateChars.push(prompt.candidateChars)
        let raw
        const compose = () => input.target === 'reel' ? composeReelByRules(input, catalog) : composeDeckByRules(input, template)
        if (complete) {
          const { system, user } = prompt
          const result = await complete({ system, user, maxOutputTokens: 8000, tier: 'fast' }, context())
          inputTokens += result.usage?.input ?? 0
          outputTokens += result.usage?.output ?? 0
          phase = 'parsing'
          raw = extractJsonObject(result.text)
        } else {
          raw = compose()
          deterministic &&= JSON.stringify(raw) === JSON.stringify(compose())
        }
        phase = 'validation'
        const { findings, value, repairs } = validateComposition(raw, catalog, input, input.hasTrack, Boolean(complete))
        for (const code of repairs ?? []) repairedByRule[code] = (repairedByRule[code] ?? 0) + 1
        if (input.target === 'reel') metrics.push({ label, ...reelMetrics(value, input, findings.map(({ code }) => code)) })
        valid++
        violations += findings.length
        if (!findings.length) conforms++
        else if (failureExamples.length < 12) failureExamples.push({ label, codes: findings.map(({ code }) => code) })
        for (const { code } of findings) byRule[code] = (byRule[code] ?? 0) + 1
      } catch (error) {
        failures[phase].push(label)
        if (failureExamples.length < 12) failureExamples.push({ label, phase, reason: complete ? error.code ?? 'failed' : error.message })
      }
    }
  }))
  const total = entries.length
  const averageViolations = valid ? violations / valid : null
  const newAssetShare = of(metrics.map((item) => item.newAssetShare))
  const variety = of(metrics.map((item) => item.variety))
  const beatCoverage = metrics.reduce((sum, item) => sum + item.covered, 0) / (metrics.reduce((sum, item) => sum + item.target, 0) || 1)
  const hookQuality = of(metrics.map((item) => item.hookQuality))
  const insertOK = of(metrics.map((item) => item.insertOK))
  const layout = of(metrics.map((item) => item.layoutWarnings))
  const eligible = metrics.filter((item) => item.motionEligible)
  const motion = { eligible: eligible.length, withMotion: eligible.filter((item) => item.hasMotion).length,
    missing: eligible.filter((item) => !item.hasMotion).map(({ label }) => label) }
  const promptChars = { max: Math.max(0, ...prompts), average: of(prompts), candidatesMax: Math.max(0, ...candidateChars) }
  const budget = promptChars.max <= 24000 && promptChars.candidatesMax <= 10000
  const gate = complete ? valid >= Math.ceil(total * .95) && averageViolations <= 1 && hookQuality >= .9 && insertOK >= .9 &&
    newAssetShare >= .4 && variety >= .7 && beatCoverage >= .7 && layout <= .5 && budget :
    valid === total && violations === 0 && newAssetShare >= .3 && deterministic && !motion.missing.length && budget
  return { id, total, valid, conforms, violations, averageViolations, newAssetShare, variety, beatCoverage, hookQuality, insertOK,
    captionTextOK: of(metrics.map((item) => item.captionTextOK)), conciseTextOK: of(metrics.map((item) => item.conciseTextOK)),
    effectTextSizeOK: of(metrics.map((item) => item.effectTextSizeOK)),
    repairedByRule, layoutWarnings: layout, promptChars, motion, deterministic: complete ? undefined : deterministic, gate, failures, failureExamples,
    byRule, inputTokens, outputTokens, wallMs: Math.round(performance.now() - started) }
}

async function main() {
  const added = fixtures.filter(({ expect }) => expect?.beats)
  for (const { id, lines, duration, expect } of added) {
    if (!isDeepStrictEqual(scriptBeats(lines, duration).map(({ beats }) => beats), expect.beats)) {
      throw new Error(`대본 박자 기대값을 확인해 주세요. ${id}`)
    }
  }
  const variants = added.flatMap((input) => trackedVariants.map((look) => ({
    ...input, id: `${input.id}/${look}`, brief: { ...input.brief, look },
  })))
  const inputs = [...fixtures, ...variants, ...fixtures.map((input) => ({ ...input, target: 'cardnews' }))]
  const baseline = await evaluate('rules', inputs)
  console.log(JSON.stringify(baseline))
  if (ruleOnly) { if (!baseline.gate) process.exitCode = 1; return }
  await Promise.all(runtime.providers.map(async (provider) => {
    const status = await provider.detect()
    if (!status.available) { console.log(JSON.stringify({ id: provider.id, ...status })); return }
    const model = runtime.model(provider.id, 'fast')
    try {
      const probe = await provider.complete({ system: 'JSON 객체 하나를 반환하세요.', user: '{"ready":true}', maxOutputTokens: 200, tier: 'fast' }, context())
      if (extractJsonObject(probe.text).ready !== true) throw new Error()
    } catch (error) {
      console.log(JSON.stringify({ id: provider.id, ...status, model, usable: false, error: error.code ?? 'probe' }))
      return
    }
    console.log(JSON.stringify({ id: provider.id, ...status, model, usable: true }))
    const result = await evaluate(provider.id, inputs, provider.complete)
    console.log(JSON.stringify(result))
    if (!result.gate) process.exitCode = 1
  }))
}
main().catch((error) => { console.error(error.message); process.exitCode = 1 })
