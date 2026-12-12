import { fileURLToPath } from 'node:url'
import { defineConfig } from 'vitest/config'

// `vitest --mode dist` runs the same suites against the built files
// (a flag, not an env var: package scripts also run in Windows shells).
export default defineConfig(({ mode }) => {
  const from = mode === 'dist' ? 'dist' : 'src'
  const at = (f: string) => fileURLToPath(new URL(`./${from}/${f}`, import.meta.url))
  return {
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
  }
})
