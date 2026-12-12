import { fileURLToPath } from 'node:url'
import { defineConfig } from 'vitest/config'

// WOUTER_DIST=1 runs the same suites against the built files.
const from = process.env.WOUTER_DIST ? 'dist' : 'src'
const at = (f: string) => fileURLToPath(new URL(`./${from}/${f}`, import.meta.url))

export default defineConfig({
  resolve: {
    alias: [
      { find: /^wouter-vue$/, replacement: at(from === 'dist' ? 'index.js' : 'index.ts') },
      {
        find: /^wouter-vue\/(hash|memory|vite)$/,
        replacement: at(from === 'dist' ? '$1.js' : '$1.ts'),
      },
    ],
  },
  test: {
    environment: 'happy-dom',
    include: ['test/**/*.test.ts'],
  },
})
