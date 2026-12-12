// Bundle size of the same imports in wouter-vue 2, wouter-vue 1 and vue-router:
// esbuild, minified, production defines, Vue external (it is in the app anyway).
import { fileURLToPath } from 'node:url'
import { brotliCompressSync, gzipSync } from 'node:zlib'
import { build } from 'esbuild'

const cases = {
  'Typical app: router, view, link, params': {
    'wouter-vue 2': `export { createRouter, View, Link, useParams } from 'wouter-vue'`,
    'wouter-vue 1': `export { Router, Switch, Route, Link, useParams } from 'wouter-vue-v1'`,
    'vue-router': `export { createRouter, createWebHistory, RouterView, RouterLink, useRoute } from 'vue-router'`,
  },
  'Everything in the main entry': {
    'wouter-vue 2': `export * from 'wouter-vue'`,
    'wouter-vue 1': `export * from 'wouter-vue-v1'`,
    'vue-router': `export * from 'vue-router'`,
  },
}

const resolveDir = fileURLToPath(new URL('..', import.meta.url))
const measure = async (contents) => {
  const r = await build({
    stdin: { contents, resolveDir, loader: 'js' },
    bundle: true,
    minify: true,
    format: 'esm',
    platform: 'browser',
    write: false,
    external: ['vue'],
    define: {
      'process.env.NODE_ENV': '"production"',
      __VUE_PROD_DEVTOOLS__: 'false',
      __DEV__: 'false',
    },
    logLevel: 'error',
  })
  const code = r.outputFiles[0].contents
  return {
    min: code.length,
    gz: gzipSync(code, { level: 9 }).length,
    br: brotliCompressSync(code).length,
  }
}

const kb = (n) => `${(n / 1024).toFixed(1)} KB`
const groups = Object.entries(cases).map(([title, libs]) => ({
  title,
  rows: Object.entries(libs).map(([name, src]) =>
    measure(src).then((r) => Object.assign(r, { name }))
  ),
}))
for (const { title, rows } of groups) {
  console.log(`\n${title}`)
  for (const r of await Promise.all(rows))
    console.log(
      `  ${r.name.padEnd(14)} min ${kb(r.min).padStart(8)}  gzip ${kb(r.gz).padStart(8)}  brotli ${kb(r.br).padStart(8)}`
    )
}
