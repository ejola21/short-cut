import { resolve } from 'node:path'
import { defineConfig } from 'electron-vite'

export default defineConfig({
  main: {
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
