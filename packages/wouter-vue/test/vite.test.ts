// @vitest-environment node

import {
  cpSync,
  mkdirSync,
  mkdtempSync,
  realpathSync,
  rmSync,
  unlinkSync,
  writeFileSync,
} from 'node:fs'
import { tmpdir } from 'node:os'
import { relative } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import vue from '@vitejs/plugin-vue'
import { build, createLogger, createServer, type Rollup } from 'vite'
import { describe, expect, it, onTestFailed, onTestFinished } from 'vitest'
import { createMatcher, type RouteRecord } from 'wouter-vue'
import pages, { fileToPath, generate, generateGroup, scan } from 'wouter-vue/vite'

const fixtures = fileURLToPath(new URL('./fixtures', import.meta.url))
const dir = `${fixtures}/pages`
const out = fileURLToPath(new URL('../node_modules/.cache/fixture-build', import.meta.url))

describe('fileToPath', () => {
  it.each([
    ['index.vue', '/'],
    ['about.vue', '/about'],
    ['users/index.vue', '/users'],
    ['users/[id].vue', '/users/:id'],
    ['blog/[[page]].vue', '/blog/:page?'],
    ['docs/[...rest].vue', '/docs/*rest'],
    ['[...all].vue', '/*all'],
    ['[...].vue', '/*'],
    ['a/[x]/b/[y].vue', '/a/:x/b/:y'],
    ['index/index.vue', '/'],
    ['indexes.vue', '/indexes'],
  ])('%s → %s', (file, path) => expect(fileToPath(file)).toBe(path))
})

describe('scan', () => {
  it('finds pages recursively, sorted, ignoring other extensions', () => {
    expect(scan(dir, ['.vue'])).toEqual([
      { file: 'about.vue', path: '/about' },
      { file: 'blog/[[page]].vue', path: '/blog/:page?' },
      { file: 'docs/[...rest].vue', path: '/docs/*rest' },
      { file: 'index.vue', path: '/' },
      { file: 'users/[id].vue', path: '/users/:id' },
      { file: 'users/index.vue', path: '/users' },
    ])
  })
})

describe('scan edge cases', () => {
  const tree = (files: string[]) => {
    const root = mkdtempSync(`${tmpdir()}/wouter-scan-`)
    onTestFinished(() => rmSync(root, { recursive: true, force: true }))
    for (const f of files) {
      const path = `${root}/${f}`
      mkdirSync(path.slice(0, path.lastIndexOf('/')), { recursive: true })
      if (f.endsWith('/')) mkdirSync(path, { recursive: true })
      else writeFileSync(path, '')
    }
    return root
  }

  it('skips folders named like pages and dot-files (editor locks)', () => {
    const root = tree(['index.vue', 'weird.vue/', '.#index.vue', '.hidden/a.vue'])
    expect(scan(root, ['.vue'])).toEqual([{ file: 'index.vue', path: '/' }])
  })

  it('supports compound extensions', () => {
    const root = tree(['about.page.vue', 'helper.vue'])
    expect(scan(root, ['.page.vue'])).toEqual([{ file: 'about.page.vue', path: '/about' }])
  })

  it.each([
    [['users.vue', 'users/index.vue']],
    [['blog/index.vue', 'blog/[[page]].vue']],
    [['p/[id].vue', 'p/[slug].vue']],
  ])('two pages for one route throw: %j', (files) => {
    expect(() => scan(tree(files), ['.vue'])).toThrow(/two pages for one route/)
  })

  it('a relative or trailing-slash dir gives the same page names', () => {
    const root = tree(['a/b.vue'])
    const rel = relative(process.cwd(), root)
    expect(scan(`${rel}/`, ['.vue'])).toEqual([{ file: 'a/b.vue', path: '/a/b' }])
  })

  it('no pages: an empty table', () => {
    expect(generate([], '/p')).toBe('export default []')
  })

  it('? and # in a page path throw', () => {
    expect(() => generate([{ file: 'a#.vue', path: '/a#' }], '/p')).toThrow(/\?/)
  })

  it('unsupported bracket names throw instead of becoming literal paths', () => {
    expect(() => fileToPath('x/[user-id].vue')).toThrow(/unsupported page name/)
    expect(() => fileToPath('x/[[...slug]].vue')).toThrow(/unsupported page name/)
  })
})

describe('generate', () => {
  const list = [
    { file: 'a.vue', path: '/a' },
    { file: 'g/b.vue', path: '/g/b' },
    { file: 'g/c.vue', path: '/g/c' },
  ]

  it('one loader per page without groups; per-page data is just the path', () => {
    const code = generate(list, '/p')
    expect(code.match(/import\(/g)).toHaveLength(3)
    expect(code).toContain('"/a,/g/b,/g/c"')
  })

  it('groups share one loader; pages reference it by index and export name', () => {
    const code = generate(list, '/p', (f) => (f.startsWith('g/') ? 'g' : undefined))
    expect(code.match(/import\(/g)).toHaveLength(2)
    expect(code).toContain('"/a,/g/b 1 p0,/g/c 1 p1"')
    expect(generateGroup(['g/b.vue', 'g/c.vue'], '/p')).toBe(
      'export{default as p0}from"/p/g/b.vue";export{default as p1}from"/p/g/c.vue"'
    )
  })

  it('the generated module builds working records', async () => {
    const code = generate(list, '/p', (f) => (f.startsWith('g/') ? 'g' : undefined))
    const loaded: string[] = []
    // replace import() with a fake module loader to run the code as is
    const run = new Function(
      'imp',
      `${code.replace('export default', 'return').replace(/import\(/g, 'imp(')}`
    )
    const routes = run(
      (id: string) => (loaded.push(id), Promise.resolve({ default: `D:${id}`, p0: 'B', p1: 'C' }))
    )
    expect(routes.map((r: RouteRecord) => r.path)).toEqual(['/a', '/g/b', '/g/c'])
    expect(await routes[0].component()).toBe('D:/p/a.vue')
    expect(await routes[2].component()).toBe('C')
    expect(loaded).toEqual(['/p/a.vue', 'virtual:wouter-pages/group/g'])
  })

  it('rejects paths that would break the encoding', () => {
    expect(() => generate([{ file: 'a b.vue', path: '/a b' }], '/p')).toThrow(/spaces, commas/)
  })
})

const run = (options: Parameters<typeof pages>[0], ssr: boolean) =>
  build({
    configFile: false,
    logLevel: 'silent',
    root: fixtures,
    plugins: [vue(), pages({ dir: 'pages', ...options })],
    build: {
      ssr,
      write: ssr,
      outDir: `${out}/${ssr ? 'ssr' : 'client'}`,
      emptyOutDir: true,
      rollupOptions: ssr
        ? { input: `${fixtures}/entry.js`, external: ['vue', /^wouter-vue/] }
        : { input: `${fixtures}/entry.js` },
    },
  })

describe('vite build', () => {
  it('SSR build: routes import, match and load their pages', async () => {
    await run({}, true)
    const { default: routes } = await import(pathToFileURL(`${out}/ssr/entry.js`).href)
    const m = createMatcher(routes as RouteRecord[])
    const page = async (url: string) => {
      const hit = m.match(url)
      if (!hit) throw new Error(`no match: ${url}`)
      const load = hit.chain[0].component as () => Promise<{ ssrRender?: unknown }>
      return [hit.params, typeof (await load()).ssrRender]
    }
    expect(await page('/users/5')).toEqual([{ id: '5' }, 'function'])
    expect(await page('/docs/a/b')).toEqual([{ rest: 'a/b' }, 'function'])
    expect(await page('/blog')).toEqual([{}, 'function'])
  })

  it('client build: one chunk per page, or one per group', async () => {
    const chunks = (r: Awaited<ReturnType<typeof run>>) =>
      ((Array.isArray(r) ? r[0] : r) as Rollup.RollupOutput).output.filter(
        (o) => o.type === 'chunk'
      )
    const own = chunks(await run({}, false))
    expect(own.filter((c) => c.isDynamicEntry)).toHaveLength(6)
    const grouped = chunks(
      await run({ chunk: (f) => (f.includes('/') ? f.split('/')[0] : 'root') }, false)
    )
    // root, users, docs, blog
    expect(grouped.filter((c) => c.isDynamicEntry)).toHaveLength(4)
  })

  it('page CSS stays attached to its lazy chunk (preloaded by vite)', async () => {
    const r = (await run({}, false)) as Rollup.RollupOutput
    const css = r.output.filter((o) => o.type === 'asset' && o.fileName.endsWith('.css'))
    expect(css.length).toBeGreaterThan(0)
    const entry = r.output.find((o) => o.type === 'chunk' && o.isEntry) as Rollup.OutputChunk
    for (const c of css) expect(entry.code).toContain(c.fileName.split('/').pop())
  })
})

describe('dev server', () => {
  it('adding or removing a page refreshes the table in every environment', async () => {
    // real path: Vite resolves symlinks in root (/var is /private/var on macOS)
    const root = realpathSync(mkdtempSync(`${tmpdir()}/wouter-pages-`))
    cpSync(fixtures, root, { recursive: true })
    // Everything Vite logs and every HMR message, printed if the test fails
    const log: string[] = []
    onTestFailed(() => console.error(`dev server log:\n${log.join('\n')}`))
    const logger = createLogger('info')
    for (const level of ['info', 'warn', 'error'] as const)
      logger[level] = (msg) => void log.push(`[${level}] ${msg}`)
    const server = await createServer({
      root,
      configFile: false,
      customLogger: logger,
      plugins: [vue(), pages({ dir: 'pages' })],
      // No OS watcher: its timing differs by platform and Vite version.
      // The test emits the watcher events Vite reacts to.
      server: { middlewareMode: true, ws: false, watch: null },
    })
    try {
      // resolves on the next full reload the plugin sends to the browser
      const reloaded = () =>
        new Promise<void>((done) => {
          const hot = server.environments.client.hot
          const send = hot.send.bind(hot)
          hot.send = ((payload: { type: string }) => {
            log.push(`[hmr] ${JSON.stringify(payload)}`)
            if (payload.type === 'full-reload') {
              hot.send = send
              done()
            }
            return send(payload as never)
          }) as typeof hot.send
        })
      const paths = async () =>
        ((await server.ssrLoadModule('virtual:wouter-pages')).default as RouteRecord[]).map(
          (r) => r.path
        )
      expect(await paths()).not.toContain('/contact')
      // the client transform runs import analysis on the table: every import resolves
      const client = await server.environments.client.transformRequest('virtual:wouter-pages')
      expect(client?.code).toContain('import(')

      // the root as Vite resolved it: the plugin compares against config.root
      const file = `${server.config.root}/pages/contact.vue`
      log.push(`[test] root ${root}, config.root ${server.config.root}`)
      let next = reloaded()
      writeFileSync(file, '<template><p>contact</p></template>')
      log.push(`[test] add ${file}`)
      server.watcher.emit('add', file)
      await next
      expect(await paths()).toContain('/contact')

      next = reloaded()
      unlinkSync(file)
      log.push(`[test] unlink ${file}`)
      server.watcher.emit('unlink', file)
      await next
      expect(await paths()).not.toContain('/contact')
    } finally {
      await server.close()
      rmSync(root, { recursive: true, force: true })
    }
  })
})
