// Builds a synthetic app with N pages three ways and reports what the route
// table costs in the entry chunk: a hand-written config (one object + import()
// per route, as with v1 or vue-router), the pages plugin, the plugin with groups.

import { mkdirSync, rmSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { gzipSync } from 'node:zlib'
import vue from '@vitejs/plugin-vue'
import { build } from 'vite'
import pages from '../dist/vite.js'

const N = Number(process.argv[2] || 1000)
const root = fileURLToPath(new URL('../node_modules/.cache/app-dist/', import.meta.url))
rmSync(root, { recursive: true, force: true })
mkdirSync(`${root}pages/section`, { recursive: true })
for (let i = 0; i < N; i++) {
  writeFileSync(`${root}pages/section/route${i}.vue`, `<template><h1>Page ${i}</h1></template>\n`)
}
writeFileSync(
  `${root}manual.js`,
  `globalThis.routes = [\n${Array.from({ length: N }, (_, i) => `  { path: '/section/route${i}', component: () => import('./pages/section/route${i}.vue') },`).join('\n')}\n]\n`
)
writeFileSync(`${root}plugin.js`, `import r from 'virtual:wouter-pages'\nglobalThis.routes = r\n`)

const measure = async (name, input, options) => {
  const r = await build({
    configFile: false,
    logLevel: 'silent',
    root,
    plugins: [vue(), pages({ dir: 'pages', ...options })],
    build: { write: false, rollupOptions: { input: `${root}${input}`, external: ['vue'] } },
  })
  const out = r.output
  const entry = out.find((o) => o.type === 'chunk' && o.isEntry)
  const files = out.filter((o) => o.type === 'chunk').length
  const gz = gzipSync(entry.code, { level: 9 }).length
  console.log(
    `${name.padEnd(34)} entry ${String(entry.code.length).padStart(7)} B  gzip ${String(gz).padStart(6)} B  per route ${(gz / N).toFixed(1)} B gz  chunks ${files}`
  )
}

console.log(`${N} pages`)
await measure('hand-written config', 'manual.js')
await measure('pages plugin, chunk per page', 'plugin.js')
await measure('pages plugin, 1 group', 'plugin.js', { chunk: () => 'all' })
await measure('pages plugin, groups of 50', 'plugin.js', {
  chunk: (f) => `g${Math.floor(Number(f.match(/\d+/)[0]) / 50)}`,
})
