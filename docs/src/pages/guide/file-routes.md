# File-based routes

The Vite plugin turns a folder of pages into a route table. This site is built that way.

## Setup

```ts
// vite.config.ts
import vue from '@vitejs/plugin-vue'
import { defineConfig } from 'vite'
import pages from 'wouter-vue/vite'

export default defineConfig({
  plugins: [vue(), pages()],
})
```

```ts
// main.ts
import { createRouter } from 'wouter-vue'
import routes from 'virtual:wouter-pages'

const router = createRouter({ routes })
```

For TypeScript, add the module type to `compilerOptions.types` in `tsconfig.json`, next to the ones you have:

```json
{ "compilerOptions": { "types": ["vite/client", "wouter-vue/pages"] } }
```

## File names

| File in `src/pages`  | Route              |
| -------------------- | ------------------ |
| `index.vue`          | `/`                |
| `about.vue`          | `/about`           |
| `users/index.vue`    | `/users`           |
| `users/[id].vue`     | `/users/:id`       |
| `blog/[[page]].vue`  | `/blog/:page?`     |
| `docs/[...rest].vue` | `/docs/*rest`      |
| `[...all].vue`       | `/*all` (404 page) |

Every page is lazy: it becomes its own chunk, loaded on first visit. Adding or removing a file updates the table in the dev server without a restart.

Rules the plugin checks, with an error at build time instead of a dead page:

- Param names are letters, digits and `_`: `[user_id].vue`, not `[user-id].vue`.
- Two files for one URL are an error: `users.vue` and `users/index.vue`, or `p/[id].vue` and `p/[slug].vue`.
- Folders and dot-files (editor locks such as `.#about.vue`) are not pages.

The table is flat: one record per file, no `children` and no custom fields. Put a shared layout in `App.vue` around `<View>`, or map the array before `createRouter`:

```ts
const titled = routes.map((r) => ({ ...r, title: r.path.slice(1) || 'Home' }))
```

## Options

```ts
pages({
  dir: 'src/pages', // where pages live
  extensions: ['.vue'], // which files are pages; this site adds '.md'
  chunk: (file) => undefined, // see below
})
```

## Grouping pages into chunks

By default each page is a chunk. That is right for most apps. With hundreds of pages, you may prefer fewer, bigger chunks. Return a group name from `chunk`:

```ts
pages({
  // all pages of a section share one chunk: users/*, admin/*, …
  chunk: (file) => file.split('/')[0],
})
```

Pages of one group load together, and the group costs one `import()` in your bundle instead of one per page.

## What it costs in your bundle

A route table is part of your main chunk. With 1000 pages:

| Route table                          | Main chunk, gzip |
| ------------------------------------ | ---------------- |
| Hand-written list of 1000 `import()` | 27.0 KB          |
| `pages()`, a chunk per page          | 26.0 KB          |
| `pages()`, groups of 50 pages        | 5.7 KB           |
| `pages()`, one group                 | 5.3 KB           |

The plugin writes each path once, as a short string, and builds the records with one small function. Most of what is left is Vite's preload map, one entry per chunk. That is why grouping helps so much.
