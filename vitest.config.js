import { defineConfig } from 'vitest/config'

export default defineConfig({
  test: {
    maxWorkers: 1,
    globals: true,
    setupFiles: ['./tests/setup.js'],
    sequence: {
      hooks: true, // jalankan hook secara berurutan
    },
  },
})
