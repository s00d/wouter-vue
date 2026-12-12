import { readdirSync } from 'node:fs'
import { relative, resolve, sep } from 'node:path'
import type { EnvironmentModuleNode, Plugin } from 'vite'

export interface PagesOptions {
  /** Pages directory. Default `src/pages`. */
  dir?: string
  /** Page file extensions. Default `['.vue']`. */
  extensions?: string[]
  /**
   * Puts pages into shared chunks: return a group name for a page file (path
   * relative to `dir`, `/`-separated), or `undefined` to give it its own chunk.
   * One group = one `import()` in the route table, whatever the number of pages.
   */
  chunk?: (file: string) => string | undefined
}

const ID = 'virtual:wouter-pages'
const GROUP = `${ID}/group/`
const VIRTUAL = /^virtual:wouter-pages(\/group\/.*)?$/
const RESOLVED = /^\0virtual:wouter-pages(\/group\/.*)?$/
const spec = (dir: string, file: string) => JSON.stringify(`${dir.split(sep).join('/')}/${file}`)

/**
 * `src/pages/users/[id].vue` → `/users/:id`; `index` → the folder path;
 * `[[id]]` → `:id?`; `[...rest]` → `*rest`. Param names are letters, digits
 * and `_`; any other bracket syntax is an error, not a literal path.
 */
export const fileToPath = (file: string, ext = file.slice(file.lastIndexOf('.'))): string =>
  `/${file
    .slice(0, -ext.length)
    .split('/')
    .filter((s) => s !== 'index')
    .map((s) => {
      const out = s
        .replace(/^\[\.\.\.(\w*)\]$/, '*$1')
        .replace(/^\[\[(\w+)\]\]$/, ':$1?')
        .replace(/^\[(\w+)\]$/, ':$1')
      if (/[[\]]/.test(out)) throw new Error(`[wouter-vue] unsupported page name: ${file}`)
      return out
    })
    .join('/')}`

/** Paths a pattern can match, with param names erased: `/b/:p?` → `/b`, `/b/:`. */
const shapes = (path: string): string[] =>
  path
    .split('/')
    .slice(1)
    .reduce<string[]>(
      (acc, seg) =>
        seg.endsWith('?')
          ? acc.flatMap((a) => [a, `${a}/:`])
          : acc.map(
              (a) => `${a}/${seg[0] === ':' ? ':' : seg[0] === '*' ? '*' : seg.toLowerCase()}`
            ),
      ['']
    )
    .map((a) => a || '/')

export interface Page {
  file: string
  path: string
}

/** Page files under `dir` (no folders, no dot-files such as editor locks), sorted. */
export function scan(dir: string, extensions: string[]): Page[] {
  const found = readdirSync(dir, { recursive: true, withFileTypes: true })
    .filter((d) => d.isFile())
    .map((d) => relative(dir, resolve(d.parentPath, d.name)).split(sep).join('/'))
    .filter((f) => !f.split('/').some((s) => s[0] === '.'))
    .toSorted()
    .flatMap((file) => {
      const ext = extensions.find((e) => file.endsWith(e))
      return ext ? [{ file, path: fileToPath(file, ext) }] : []
    })
  // two files for one URL would leave one of them unreachable
  const seen = new Map<string, string>()
  for (const { file, path } of found)
    for (const shape of shapes(path)) {
      const other = seen.get(shape)
      if (other) throw new Error(`[wouter-vue] two pages for one route: ${other}, ${file}`)
      seen.set(shape, file)
    }
  return found
}

/**
 * Generates the route table module. Per page it emits only its path; a loader
 * index when it differs from the row, and an export name for grouped pages.
 * The code that builds the records is written once.
 */
export function generate(list: Page[], dir: string, chunk?: PagesOptions['chunk']): string {
  const loaders: string[] = []
  const groups = new Map<string, { index: number; files: string[] }>()
  const rows = list.map(({ file, path }, row) => {
    if (/[ ,]/.test(path) || /[?#]/.test(file))
      throw new Error(`[wouter-vue] page path must not contain spaces, commas, ? or #: ${file}`)
    const name = chunk?.(file)
    if (name === undefined) {
      loaders.push(`()=>import(${spec(dir, file)})`)
      const i = loaders.length - 1
      return i === row ? path : `${path} ${i}`
    }
    let g = groups.get(name)
    if (!g) {
      g = { index: loaders.length, files: [] }
      groups.set(name, g)
      loaders.push(`()=>import(${JSON.stringify(GROUP + name)})`)
    }
    g.files.push(file)
    return `${path} ${g.index} p${(g.files.length - 1).toString(36)}`
  })
  if (!rows.length) return 'export default []'
  return `const L=[${loaders.join(',')}];export default ${JSON.stringify(rows.join(','))}.split(",").map((s,k)=>{const[path,i=k,e]=s.split(" ");return{path,component:()=>L[i]().then(m=>m[e||"default"])}})`
}

export const generateGroup = (files: string[], dir: string): string =>
  files.map((f, i) => `export{default as p${i.toString(36)}}from${spec(dir, f)}`).join(';')

/**
 * File-based routes: `import routes from 'virtual:wouter-pages'` gives a
 * `RouteRecord[]` for `createRouter({ routes })`.
 */
export default function pages({
  dir = 'src/pages',
  extensions = ['.vue'],
  chunk,
}: PagesOptions = {}): Plugin {
  let root = process.cwd()
  let groups = new Map<string, string[]>()
  const abs = () => resolve(root, dir)
  return {
    name: 'wouter-vue:pages',
    configResolved(config) {
      root = config.root
    },
    // filters keep Vite from calling into JS for every other module
    resolveId: {
      filter: { id: VIRTUAL },
      handler: (id) => `\0${id}`,
    },
    load: {
      filter: { id: RESOLVED },
      handler(id) {
        if (id === `\0${ID}`) {
          // `vite build --watch`: rebuild when a page is added or removed.
          // Not in dev: there it would become an import of the directory, and
          // hotUpdate below handles added and removed pages.
          if (this.environment.mode === 'build') this.addWatchFile(abs())
          const list = scan(abs(), extensions)
          groups = new Map()
          for (const p of list) {
            const name = chunk?.(p.file)
            if (name !== undefined) groups.set(name, [...(groups.get(name) || []), p.file])
          }
          return generate(list, abs(), chunk)
        }
        if (id.startsWith(`\0${GROUP}`)) {
          const files = groups.get(id.slice(GROUP.length + 1))
          if (!files) throw new Error(`[wouter-vue] unknown page group: ${id.slice(1)}`)
          return generateGroup(files, abs())
        }
      },
    },
    // a page added or removed changes the table: invalidate it in every
    // environment (client, ssr, …) and reload the page
    hotUpdate({ type, file, timestamp }) {
      const pagesDir = `${abs().split(sep).join('/')}/`
      const name = file.split(sep).join('/')
      if (
        type === 'update' ||
        !name.startsWith(pagesDir) ||
        name
          .slice(pagesDir.length)
          .split('/')
          .some((seg) => seg[0] === '.') ||
        !extensions.some((e) => name.endsWith(e))
      )
        return
      const graph = this.environment.moduleGraph
      const seen = new Set<EnvironmentModuleNode>()
      for (const [id, mod] of graph.idToModuleMap)
        if (RESOLVED.test(id)) graph.invalidateModule(mod, seen, timestamp, true)
      if (this.environment.name === 'client') this.environment.hot.send({ type: 'full-reload' })
      return []
    },
  }
}
