import { McpServer } from '@modelcontextprotocol/server'
import { z } from 'zod'
import { registerWorkflow } from './workflow.mjs'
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
          ? '앱 응답을 기다리는 중이에요. 잠시 뒤 작업 상태를 확인해 주세요.'
          : error instanceof EngineError ? error.message : '앱과 연결이 끊겼어요. short-cut이 열려 있는지 확인해 주세요.'
        return { ...answer(summary), isError: true }
      }
    })
  }

  tool('shortcut_status', '앱 버전과 받아쓰기 모델 준비 상태를 확인해요.', z.object({}), async (_, call) => {
    const health = await call('GET', '/v1/health')
    const states = { ready: '준비 완료', installing: '설치 중', missing: '설치 필요' }
    const models = health.runtime.models
    return answer(`short-cut ${health.engineVersion}에 연결했어요. 기본 모델은 ${states[models.whisperMedium] ?? '상태 확인 필요'}, 작은 모델은 ${states[models.whisperSmall] ?? '상태 확인 필요'}예요.`, health)
  })

  tool('scenes_list', '장면 목록을 보여 줘요. 분류나 쓰임으로 거를 수 있어요.', z.object({
    category: z.string().optional(), use: z.enum(['hook', 'body', 'proof', 'cta', 'any']).optional(),
  }), async ({ category, use }, call) => {
    const catalog = await call('GET', '/v1/catalog')
    const scenes = catalog.scenes.filter((scene) => (!category || scene.category === category) &&
      (!use || scene.uses.includes(use) || scene.uses.includes('any')))
      .map(({ id, name, kind, category, uses }) => ({ id, name, kind, category, uses }))
    return answer(scenes.map(({ id, name }) => `${id} · ${name}`).join('\n') || '조건에 맞는 장면이 없어요.', { scenes })
  })

  registerWorkflow(tool, answer)
  return server
}
