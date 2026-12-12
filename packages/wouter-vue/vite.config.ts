import { defineConfig } from 'vite'

// Unminified ESM: the app's bundler minifies and tree-shakes across modules.
export default defineConfig({
  build: {
    target: 'es2020',
    minify: false,
    lib: {
      entry: {
        index: 'src/index.ts',
        hash: 'src/hash.ts',
        memory: 'src/memory.ts',
        vite: 'src/vite.ts',
      },
      formats: ['es'],
    },
    rollupOptions: {
      external: ['vue', '@vue/devtools-api', /^node:/],
      output: { chunkFileNames: '[name].js' },
    },
  },
})
