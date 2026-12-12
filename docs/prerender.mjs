// Writes a static HTML file per page (and 404.html), rendered by the docs app
// itself on the server, so every URL works on static hosting and without JS.
import { mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { dirname, join, relative, sep } from 'node:path'
import { fileURLToPath } from 'node:url'

const dist = new URL('./dist/', import.meta.url)
const server = new URL('.server/entry-server.js', dist)
const { render, paths } = await import(server.href)
const template = readFileSync(new URL('index.html', dist), 'utf8')

const APP = '<div id="app"><!--app-->'
if (!template.includes(APP) || !/<title>.*<\/title>/.test(template))
  throw new Error('prerender: dist/index.html lost its <div id="app"><!--app--> or <title>')

// every page file must be in nav.ts (sidebar, titles, this list), and back
const pagesDir = fileURLToPath(new URL('./src/pages/', import.meta.url))
const files = readdirSync(pagesDir, { recursive: true, withFileTypes: true })
  .filter((d) => d.isFile() && /\.(md|vue)$/.test(d.name))
  .map((d) => relative(pagesDir, join(d.parentPath, d.name)).split(sep).join('/'))
  .filter((f) => !f.includes('[')) // the 404 page
  .map((f) => `/${f.replace(/\.(md|vue)$/, '').replace(/(^|\/)index$/, '')}`)
const missing = [
  ...files.filter((p) => !paths.includes(p)),
  ...paths.filter((p) => !files.includes(p)),
]
if (missing.length) throw new Error(`prerender: pages and nav.ts differ: ${missing.join(', ')}`)

// the search links to heading ids computed from the markdown source: each must
// be an id on the rendered page
const { headings } = await import('./slug.ts')
const anchors = (path, html) => {
  const file = new URL(`./src/pages${path}.md`, import.meta.url)
  let md
  try {
    md = readFileSync(file, 'utf8')
  } catch {
    return // a .vue page
  }
  const lost = headings(md).filter((h) => !html.includes(`id="${h.id}"`))
  if (lost.length) throw new Error(`prerender: ${path}: no anchor ${lost.map((h) => h.id)}`)
}

// functions: `$&` and friends in the page are not replacement patterns
const page = async (path) => {
  const { html, title, url } = await render(path)
  anchors(path, html)
  return template
    .replace(APP, () => `<div id="app" data-url="${url}">${html}`)
    .replace(/<title>.*<\/title>/, () => `<title>${title}</title>`)
}

// `/guide/routes` → `guide/routes.html`: static hosts serve it for the URL
// without the extension or a trailing slash
const write = async (path, file) => {
  mkdirSync(dirname(file), { recursive: true })
  writeFileSync(file, await page(path))
}
await Promise.all([
  ...paths.map((path) =>
    write(path, fileURLToPath(new URL(path === '/' ? 'index.html' : `.${path}.html`, dist)))
  ),
  write('/404', fileURLToPath(new URL('404.html', dist))),
])
rmSync(new URL('.server/', dist), { recursive: true })
console.log(`prerendered ${paths.length} pages + 404.html`)
