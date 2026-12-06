#!/usr/bin/env node
import { serveStdio } from '@modelcontextprotocol/server/stdio'
import { createEngine } from './engine.mjs'
import { createServer } from './server.mjs'

const engine = createEngine()
engine.start()
serveStdio(() => createServer(engine))
