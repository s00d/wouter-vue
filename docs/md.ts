// Markdown pages: `.md` → a Vue SFC `<DocPage :toc>` with the rendered HTML.
// Code is highlighted at build time; headings get ids; site links get the base.
import Shiki from '@shikijs/markdown-it'
import MarkdownIt from 'markdown-it'
import type { Plugin } from 'vite'

const slug = (s: string) =>
  s
    .toLowerCase()
    .replace(/<[^>]+>|&\w+;/g, '')
    .replace(/[^\w]+/g, '-')
    .replace(/^-|-$/g, '')

const ENTITIES: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', '#39': "'" }
/** Heading text from markdown-it HTML: entities back to characters. */
const unescape = (s: string) => s.replace(/&(amp|lt|gt|quot|#39);/g, (_, e: string) => ENTITIES[e])
/** Vue decodes entities in attribute values: encode `&` and the quote we use. */
const attr = (s: string) => s.replace(/&/g, '&amp;').replace(/'/g, '&#39;')

export default async function markdown(): Promise<Plugin> {
  const md = MarkdownIt({ html: true, linkify: true, typographer: true })
  md.use(
    await Shiki({
      themes: { light: 'github-light', dark: 'github-dark' },
      defaultColor: 'light-dark()',
    })
  )
  let base = '/'
  return {
    name: 'docs:markdown',
    enforce: 'pre',
    configResolved(config) {
      base = config.base
    },
    transform: {
      filter: { id: /\.md$/ },
      handler(src, id) {
        const toc: { id: string; text: string }[] = []
        const used = new Map<string, number>()
        const html = md
          .render(src)
          .replace(/<(h[23])>(.*?)<\/\1>/g, (_, tag: string, text: string) => {
            // repeated headings get -2, -3… so every anchor is unique
            const plain = slug(text)
            const n = (used.get(plain) ?? 0) + 1
            used.set(plain, n)
            const anchor = n > 1 ? `${plain}-${n}` : plain
            if (tag === 'h2') toc.push({ id: anchor, text: unescape(text.replace(/<[^>]+>/g, '')) })
            return `<${tag} id="${anchor}"><a class="anchor" href="#${anchor}" aria-label="Link to this section">#</a>${text}</${tag}>`
          })
          .replace(/href="\/(?!\/)/g, `href="${base}`)
          .replace(/<pre class="shiki/g, '<div class="code"><button class="copy">Copy</button>$&')
          .replace(/<\/pre>/g, '</pre></div>')
        // v-pre: `{{ }}` in code samples is text, not a Vue binding
        const body = `<div v-pre>${html}</div>`
        // a page gets the doc layout; a markdown file imported elsewhere is a fragment
        return id.includes('/src/pages/')
          ? `<template><DocPage :toc='${attr(JSON.stringify(toc))}'>${body}</DocPage></template>`
          : `<template><div class="doc">${body}</div></template>`
      },
    },
  }
}
