import { isSceneNumber, matchesSceneNumber, matchesSet } from './scene-lookup.mjs'
import { McpServer } from '@modelcontextprotocol/server'
import { z } from 'zod'
import { matchesTemplate, registerWorkflow, templateNumber } from './workflow.mjs'
import { EngineError } from './engine.mjs'
import { existsSync, readFileSync } from 'node:fs'

const { version } = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8'))
const guide = new URL('./guide.ko.md', import.meta.url)
const instructions = existsSync(guide) ? readFileSync(guide, 'utf8') : undefined

export const text = (value) => ({ type: 'text', text: value })
export const answer = (summary, data) => ({ content: [text(summary)], ...(data && { structuredContent: data }) })

export function createServer(engine) {
  const server = new McpServer({ name: 'short-cut', version }, { instructions })

  function tool(name, description, inputSchema, run, timeout = () => 1_850) {
    server.registerTool(name, { description, inputSchema }, async (input, context) => {
      const duration = timeout(input)
      const budget = performance.now() + duration
      const signal = AbortSignal.any([context.mcpReq.signal, AbortSignal.timeout(duration)])
      try {
        return await run(input, (method, path, body) => engine.call(method, path, body, signal), budget, signal)
      } catch (error) {
        const summary = signal.aborted
          ? '쇼트컷의 답을 기다리고 있어요. 잠시 뒤 만들기 진행을 다시 확인해 주세요.'
          : error instanceof EngineError ? error.message : '앱과 연결이 끊겼어요. short-cut이 열려 있는지 확인해 주세요.'
        return { ...answer(summary), isError: true }
      }
    })
  }

  tool('shortcut_status', '쇼트컷이 열려 있고 받아쓰기가 준비됐는지 확인해요.', z.object({}), async (_, call) => {
    const health = await call('GET', '/v1/health')
    const states = { ready: '준비 완료', installing: '설치 중', missing: '설치 필요' }
    const models = health.runtime.models
    return answer(`short-cut ${health.engineVersion}에 연결했어요. 더 정확한 받아쓰기는 ${states[models.whisperMedium] ?? '상태 확인 필요'}, 더 빠른 받아쓰기는 ${states[models.whisperSmall] ?? '상태 확인 필요'}예요.`, health)
  })

  tool('scenes_list', '영상에 넣을 장면과 카드뉴스 만들기 예시를 보여 줘요.', z.object({
    category: z.string().optional(), use: z.enum(['hook', 'body', 'proof', 'cta', 'any']).optional(),
    template: templateNumber.optional(), query: z.string().max(100).optional(),
  }), async ({ category, use, template, query }, call) => {
    const catalog = await call('GET', '/v1/catalog')
    const numbered = Boolean(query && isSceneNumber(query))
    const matches = (id, ...names) => !query || (numbered ? matchesSceneNumber(id, query)
      : [id, ...names].some((value) => value?.toLowerCase().includes(query.trim().toLowerCase())))
    const scenes = catalog.scenes.filter((scene) => !template && (!category || scene.category === category) &&
      (!use || scene.uses.includes(use) || scene.uses.includes('any')))
      .flatMap(({ id, name, description, kind, category, uses, presets, legacyId }) => {
        const variants = presets?.filter((preset) => matches(preset.legacyId, name, preset.name, description))
          .map(({ id, name, params, legacyId, options, sfx }) =>
            ({ id, name, ...(legacyId ? { legacyId, options } : { params }), ...(sfx && { sfx }) }))
        const match = matches(legacyId, name, description)
        return match || variants?.length
          ? [{ id, name, description, kind, category, uses, ...(match && legacyId && { legacyId }),
            ...(variants?.length && { presets: variants }) }]
          : []
      })
    const templates = (!query && !use && (!category || category === 'card') ? catalog.templates ?? [] : [])
      .filter((entry) => !template || matchesTemplate(entry, template))
      .map(({ id, legacyId, name, group, description }) => ({ id, legacyId, name, group, description }))
    const groups = {
      motion: scenes.flatMap(({ presets: _presets, ...entry }) => entry.legacyId?.startsWith('M') ? [entry] : []),
      effects: scenes.flatMap(({ legacyId, ...entry }) => {
        if (legacyId?.startsWith('R')) return [{ ...entry, legacyId }]
        return entry.presets?.length ? [entry] : []
      }),
    }
    const describe = (entries) => entries.flatMap(({ name, description, legacyId, presets }) => [
      ...(numbered && !matches(legacyId) ? [] : [[legacyId, name, description].filter(Boolean).join(' · ')]),
      ...(numbered ? (presets ?? []).map((preset) => [preset.legacyId, preset.name ?? name].join(' · ')) : []),
    ])
    const labels = [
      ...(numbered ? [...(groups.motion.length ? ['모션 그래픽', ...describe(groups.motion)] : []),
        ...(groups.effects.length ? ['영상 효과', ...describe(groups.effects)] : [])] : describe(scenes)),
      ...templates.map(({ legacyId, name, group }) => [legacyId, name, group].filter(Boolean).join(' · ')),
    ]
    return answer(labels.join('\n') || '조건에 맞는 장면이나 예시가 없어요. 다른 종류를 골라 보세요.',
      { scenes, ...(numbered && { groups }), ...(templates.length && { templates }) })
  })

  tool('sets_list', '릴스에 넣을 효과 세트를 번호나 이름으로 찾아요.', z.object({
    query: z.string().max(100).default(''),
  }), async ({ query }, call) => {
    const catalog = await call('GET', '/v1/catalog')
    const sets = (catalog.sets ?? []).filter((set) => matchesSet(set, query))
      .map(({ id, name, description }) => ({ id, name, description }))
    return answer(sets.map(({ id, name, description }) => `${id} · ${name}\n${description}`).join('\n') ||
      '찾는 세트가 없어요.', { sets })
  })

  registerWorkflow(tool, answer)
  return server
}
