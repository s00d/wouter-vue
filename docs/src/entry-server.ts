import { renderToString } from '@vue/server-renderer'
import { memory } from 'wouter-vue/memory'
import { createDocs } from './app'
import { pages, titleOf } from './nav'

export const paths = ['/', ...pages.map((p) => p.path)]

/** `path` is relative to the base; the 404 page renders for an unknown one. */
export async function render(path: string) {
  const url = import.meta.env.BASE_URL.replace(/\/$/, '') + path
  const { app } = createDocs(memory(url))
  return { html: await renderToString(app), title: titleOf(path), url }
}
