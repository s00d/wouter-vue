import vue from '@vitejs/plugin-vue'
import { defineConfig } from 'vite'
import pages from 'wouter-vue/vite'
import markdown from './md.ts'

export default defineConfig({
  // GitHub Pages serves the site from /wouter-vue/
  base: process.env.GITHUB_PAGES ? '/wouter-vue/' : '/',
  plugins: [
    markdown(),
    vue({ include: [/\.vue$/, /\.md$/] }),
    // the docs are routed by wouter-vue itself: every file in src/pages is a page
    pages({ extensions: ['.vue', '.md'] }),
  ],
})
