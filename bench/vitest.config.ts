import { defineConfig } from 'vitest/config'

// Benchmarks run against the built package (dist), the code users get:
// run them with `pnpm bench` at the root, which builds it first.
export default defineConfig({
  test: { environment: 'happy-dom', include: ['*.bench.ts'] },
})
