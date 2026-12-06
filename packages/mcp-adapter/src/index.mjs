#!/usr/bin/env node
import { StdioServerTransport } from '@modelcontextprotocol/server/stdio'
import { createEngine } from './engine.mjs'
import { createServer } from './server.mjs'

const engine = createEngine()
engine.start()
await createServer(engine).connect(new StdioServerTransport())
