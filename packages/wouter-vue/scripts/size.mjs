// Size budget: bundles typical imports from dist like an app would (vue external),
// minifies, and fails when gzip size exceeds the budget.

import { fileURLToPath } from 'node:url'
import { brotliCompressSync, gzipSync } from 'node:zlib'
import { build } from 'esbuild'

const dist = fileURLToPath(new URL('../dist/', import.meta.url)).replaceAll('\\', '/')
const cases = [
  ['all of index', `export * from '${dist}index.js'`, 2900],
  [
    'createRouter + View + Link',
    `export { createRouter, View, Link } from '${dist}index.js'`,
    2450,
  ],
  ['Route + Link (no table)', `export { Route, Link } from '${dist}index.js'`, 2550],
  ['memory', `export { memory } from '${dist}memory.js'`, 350],
  ['hash', `export { hash } from '${dist}hash.js'`, 500],
]

const measure = async ([name, contents, budget]) => {
  const r = await build({
    stdin: { contents, resolveDir: dist, loader: 'js' },
    bundle: true,
    minify: true,
    format: 'esm',
    write: false,
    external: ['vue'],
    // what an app's production build sets (Vite, Vue CLI…): drops the devtools chunk
    define: { 'process.env.NODE_ENV': '"production"', __VUE_PROD_DEVTOOLS__: 'false' },
    logLevel: 'error',
  })
  const code = r.outputFiles[0].contents
  const gz = gzipSync(code, { level: 9 }).length
  const br = brotliCompressSync(code).length
  return { name, budget, min: code.length, gz, br, ok: gz <= budget }
}

const results = await Promise.all(cases.map(measure))
for (const { name, budget, min, gz, br, ok } of results)
  console.log(
    `${ok ? 'ok  ' : 'FAIL'} ${name.padEnd(28)} min ${String(min).padStart(5)}  gzip ${String(gz).padStart(5)}  brotli ${String(br).padStart(5)}  budget ${budget}`
  )
process.exit(results.every((r) => r.ok) ? 0 : 1)
