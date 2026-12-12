import vue from '@vitejs/plugin-vue'
import { defineConfig } from 'vite'

export default defineConfig({
  plugins: [vue()],
  // the e2e tests run against `vite preview` on this port
  preview: { port: 4174, strictPort: true },
})
