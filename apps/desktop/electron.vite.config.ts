import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { defineConfig } from 'electron-vite'
import defaults from './src/main/engine/compose/default-settings.json' with { type: 'json' }
import { canReleaseCli } from './src/main/engine/compose/release-gate.ts'

function cliApproved() {
  if (!defaults.providers.cli.release) return false
  try {
    return canReleaseCli(true, readFileSync(resolve('../../docs/legal/cli-providers.md'), 'utf8'))
  } catch { return false }
}

export default defineConfig({
  main: {
    define: { __SHORTCUT_CLI_RELEASE_APPROVED__: JSON.stringify(cliApproved()) },
    build: { rolldownOptions: { input: {
      index: resolve('src/main/index.ts'),
      tracker: resolve('src/main/electron/tracker.ts'),
      compositor: resolve('src/main/electron/render/compositor.ts'),
    } } },
  },
  preload: {
    build: { rolldownOptions: { input: {
      index: resolve('src/preload/index.ts'),
      tracker: resolve('src/preload/tracker.ts'),
      compositor: resolve('src/preload/compositor.ts'),
    } } },
  },
  renderer: {
    oxc: { jsx: { runtime: 'automatic' } },
  },
})
