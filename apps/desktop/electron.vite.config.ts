import { defineConfig } from 'electron-vite'

export default defineConfig({
  main: {},
  preload: {},
  renderer: {
    oxc: { jsx: { runtime: 'automatic' } },
  },
})
