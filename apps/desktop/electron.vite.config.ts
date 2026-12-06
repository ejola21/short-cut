import { resolve } from 'node:path'
import { defineConfig } from 'electron-vite'

export default defineConfig({
  main: {
    build: { rolldownOptions: { input: {
      index: resolve('src/main/index.ts'),
      tracker: resolve('src/main/electron/tracker.ts'),
    } } },
  },
  preload: {
    build: { rolldownOptions: { input: {
      index: resolve('src/preload/index.ts'),
      tracker: resolve('src/preload/tracker.ts'),
    } } },
  },
  renderer: {
    oxc: { jsx: { runtime: 'automatic' } },
  },
})
