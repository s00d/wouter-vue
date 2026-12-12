// Writes a static HTML file per page (and 404.html), rendered by the docs app
// itself on the server, so every URL works on static hosting and without JS.
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { dirname } from 'node:path'
import { fileURLToPath } from 'node:url'

const dist = new URL('./dist/', import.meta.url)
const server = new URL('.server/entry-server.js', dist)
const { render, paths } = await import(server.href)
const template = readFileSync(new URL('index.html', dist), 'utf8')

const page = async (path) => {
  const { html, title, url } = await render(path)
  return template
    .replace('<div id="app"><!--app-->', `<div id="app" data-url="${url}">${html}`)
    .replace(/<title>.*<\/title>/, `<title>${title}</title>`)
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
