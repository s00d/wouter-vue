// Runs the test suite against the built dist with a pinned dependency set in an
// isolated project: `node scripts/compat.mjs min` (oldest supported) or `latest`.
import { execSync } from 'node:child_process'
import { cpSync, mkdirSync, rmSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

const sets = {
  min: {
    vue: '3.5.0',
    '@vue/server-renderer': '3.5.0',
    '@vue/devtools-api': '8.2.1',
    vite: '7.0.0',
    '@vitejs/plugin-vue': '6.0.0',
    vitest: '3.2.0',
    'happy-dom': '17.0.0',
    '@vue/test-utils': '2.4.0',
  },
  latest: {
    vue: 'latest',
    '@vue/server-renderer': 'latest',
    '@vue/devtools-api': 'latest',
    vite: 'latest',
    '@vitejs/plugin-vue': 'latest',
    vitest: 'latest',
    'happy-dom': 'latest',
    '@vue/test-utils': 'latest',
  },
}
const name = process.argv[2] || 'min'
const repo = fileURLToPath(new URL('..', import.meta.url))
const dir = `${repo}node_modules/.cache/compat-${name}/`
rmSync(dir, { recursive: true, force: true })
mkdirSync(dir, { recursive: true })
for (const p of ['dist', 'test', 'pages.d.ts'])
  cpSync(`${repo}${p}`, `${dir}${p}`, { recursive: true })
writeFileSync(
  `${dir}package.json`,
  JSON.stringify(
    { name: `compat-${name}`, private: true, type: 'module', devDependencies: sets[name] },
    null,
    2
  )
)
writeFileSync(
  `${dir}vitest.config.js`,
  `import { fileURLToPath } from 'node:url'
const at = (f) => fileURLToPath(new URL('./dist/' + f, import.meta.url))
export default {
  resolve: { alias: [
    { find: /^wouter-vue$/, replacement: at('index.js') },
    { find: /^wouter-vue\\/(hash|memory|vite)$/, replacement: at('$1.js') },
  ] },
  test: {
    environment: 'happy-dom',
    include: ['test/**/*.test.ts'],
    // this project sits in node_modules/.cache: without this, vitest imports
    // dist natively, and vi.mock (test/devtools) would not reach its imports
    server: { deps: { inline: [new RegExp('/dist/')] } },
  },
}
`
)
const run = (cmd) => execSync(cmd, { cwd: dir, stdio: 'inherit' })
// --ignore-scripts: `latest` has no lockfile and no release-age gate here
run('npm install --ignore-scripts --no-audit --no-fund --loglevel=error')
run('npm ls vue vite vitest --depth=0')
run('npx vitest --run')
