import { defineConfig } from 'electron-vite'

export default defineConfig({
  main: {},
  renderer: {
    oxc: { jsx: { runtime: 'automatic' } },
  },
})
