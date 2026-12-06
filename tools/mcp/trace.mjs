import { spawn } from 'node:child_process'
import { appendFileSync } from 'node:fs'
import { createInterface } from 'node:readline'

const [entry] = process.argv.slice(2)
const child = spawn(process.execPath, [entry], { stdio: ['pipe', 'pipe', 'inherit'] })
const pending = new Map()
process.stdin.pipe(child.stdin)
child.stdout.pipe(process.stdout)
createInterface({ input: process.stdin }).on('line', (line) => {
  try {
    const message = JSON.parse(line)
    if (message.method === 'tools/call') pending.set(message.id, { tool: message.params.name, start: performance.now() })
  } catch { /* 여기서는 유효한 MCP 요청의 시간만 기록한다. */ }
})
createInterface({ input: child.stdout }).on('line', (line) => {
  const message = JSON.parse(line)
  const request = pending.get(message.id)
  if (!request) return
  pending.delete(message.id)
  const value = message.result
  const { status, path, warnings } = value?.structuredContent ?? {}
  appendFileSync(process.env.SHORTCUT_MCP_TRACE, JSON.stringify({
    tool: request.tool, ms: Math.round(performance.now() - request.start),
    status, path, warnings: warnings?.length, error: Boolean(message.error || value?.isError),
    images: value?.content?.filter(({ type }) => type === 'image').length,
  }) + '\n')
})
child.stdin.on('error', () => process.stdin.pause())
child.once('exit', (code) => {
  process.stdin.pause()
  process.exitCode = code ?? 1
})
