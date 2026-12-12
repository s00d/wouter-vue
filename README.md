<p align="center"><img src="https://raw.githubusercontent.com/s00d/wouter-vue/main/docs/public/logo.svg" width="96" height="96" alt="wouter-vue"></p>

# wouter-vue

[![npm](https://img.shields.io/npm/v/wouter-vue)](https://www.npmjs.com/package/wouter-vue)
[![CI](https://github.com/s00d/wouter-vue/actions/workflows/ci.yml/badge.svg)](https://github.com/s00d/wouter-vue/actions/workflows/ci.yml)
[![License](https://img.shields.io/npm/l/wouter-vue)](https://github.com/s00d/wouter-vue/blob/main/LICENSE)
[![Donate](https://img.shields.io/badge/Donate-Donationalerts-ff4081)](https://www.donationalerts.com/r/s00d88)

A tiny, fast router for Vue 3: route tables, nested layouts, lazy pages, file-based routes and SSR in **2.8 KB gzip**, with no dependencies besides Vue.

**[Documentation →](https://s00d.github.io/wouter-vue/)**

```sh
npm i wouter-vue
```

```ts
// main.ts
import { createApp } from 'vue'
import { createRouter } from 'wouter-vue'
import App from './App.vue'

const router = createRouter({
  routes: [
    { path: '/', component: () => import('./pages/Home.vue') },
    { path: '/users/:id', component: () => import('./pages/User.vue') },
    { path: '/*', component: () => import('./pages/NotFound.vue') },
  ],
})

createApp(App).use(router).mount('#app')
```

```vue
<!-- App.vue -->
<script setup lang="ts">
import { Link, View } from 'wouter-vue'
</script>

<template>
  <Link href="/" active-class="active">Home</Link>
  <Link href="/users/1" active-class="active">User 1</Link>
  <View />
</template>
```

## Why

| Typical app, gzip        | Navigate (1000 routes, 100 links) | Server render |
| ------------------------ | --------------------------------- | ------------- |
| wouter-vue 2: **2.4 KB** | **2.0 µs**                        | **0.49 ms**   |
| vue-router 5: 10.0 KB    | 67 µs                             | 8.1 ms        |

Same app for both, results checked before timing. Method and all scenarios: [Performance](https://s00d.github.io/wouter-vue/performance).

- Routes are matched by a tree walk: static routes cost the depth of the URL, not the number of routes.
- One match per navigation; layouts are not remounted on param changes.
- With 1000 links on screen, a navigation re-renders two of them.
- File-based routes with a Vite plugin that keeps a 1000-page route table small.
- Browser, hash and memory locations; SSR with redirects.
- [Vue DevTools](https://s00d.github.io/wouter-vue/guide/devtools): routes inspector with search by URL, navigation timeline, routing tags in the component tree. Development only.

Requires Vue 3.5+, and Vite 7+ for the plugin. ESM only.

## Upgrading from v1

Version 2 is a rewrite with a smaller API: see the [migration guide](https://s00d.github.io/wouter-vue/migration) and [CHANGELOG](https://github.com/s00d/wouter-vue/blob/main/CHANGELOG.md).

## Repository

| Folder                |                                              |
| --------------------- | -------------------------------------------- |
| `packages/wouter-vue` | the library                                  |
| `docs`                | the documentation site, routed by wouter-vue |
| `playground`          | demo app with Playwright e2e tests           |
| `bench`               | benchmarks against vue-router and v1         |

```sh
pnpm install
pnpm check      # format, lint, types, knip, tests on dist, package lint, size
pnpm bench      # benchmarks
pnpm docs       # docs dev server
pnpm playground # playground dev server
```

Inspired by [wouter](https://github.com/molefrog/wouter) for React. MIT license.
