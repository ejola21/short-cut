import { fileURLToPath } from 'node:url'
import { Client } from '@modelcontextprotocol/client'
import { StdioClientTransport } from '@modelcontextprotocol/client/stdio'

export async function connect(t, env, mode = 'legacy') {
  const entry = fileURLToPath(new URL('../src/index.mjs', import.meta.url))
  const client = new Client({ name: 'short-cut-check', version: '1.0.0' }, { versionNegotiation: { mode } })
  await client.connect(new StdioClientTransport({ command: process.execPath, args: [entry], env }))
  t.after(() => client.close())
  return client
}
