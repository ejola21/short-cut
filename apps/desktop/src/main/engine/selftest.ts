import { rename, writeFile } from 'node:fs/promises'
import { setTimeout as delay } from 'node:timers/promises'
import type { JobHandler } from './handlers.ts'
import type { enginePaths } from './paths.ts'

export function selftestHandler(paths: ReturnType<typeof enginePaths>): JobHandler {
  return {
    type: 'selftest',
    lane: 'analysis',
    inputSchema: { type: 'object', properties: { ask: { type: 'boolean' } }, additionalProperties: false },
    async run(ctx) {
      const options = { signal: ctx.signal }
      ctx.progress('prepare', 10, '엔진 상태를 확인하는 중입니다.')
      await delay(1000, undefined, options)
      if (ctx.input.ask === true) {
        await ctx.ask({ prompt: '엔진 점검을 계속할까요?', schema: { type: 'boolean', const: true } })
      }
      ctx.progress('check', 50, '작업 기능을 점검하는 중입니다.')
      await delay(1000, undefined, options)
      ctx.progress('write', 90, '점검 결과를 저장하는 중입니다.')
      await delay(1000, undefined, options)
      const result = paths.artifact(ctx.job.projectId, ctx.job.id, 'selftest.txt')
      const text = '엔진 자체 점검을 완료했습니다.\n'
      ctx.signal.throwIfAborted()
      await writeFile(result.temp, text)
      await rename(result.temp, result.file)
      return { artifacts: [{ kind: 'text', label: '엔진 자체 점검 결과', path: result.file, bytes: Buffer.byteLength(text) }] }
    },
  }
}
