import vue from '@vitejs/plugin-vue'
import { defineConfig } from 'vite'
import devtools from 'vite-plugin-vue-devtools'

export default defineConfig({
  // Vue DevTools in `pnpm dev` (Alt+Shift+D): wouter-vue adds its Routes inspector and timeline
  plugins: [vue(), devtools()],
  // the e2e tests run against `vite preview` on this port
  preview: { port: 4174, strictPort: true },
})
