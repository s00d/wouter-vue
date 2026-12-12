# Getting started

wouter-vue is a router for Vue 3. You describe routes in a table, put a `<View>` where the page goes, and use `<Link>` for navigation. The main entry is about 2.6 KB gzip and has no dependencies besides Vue.

## Install

```sh
npm i wouter-vue
```

Vue 3.5 or newer is required. For file-based routes you also need Vite 7 or newer.

## Create a router

```ts
// main.ts
import { createApp } from 'vue'
import { createRouter } from 'wouter-vue'
import App from './App.vue'
import Home from './pages/Home.vue'

const router = createRouter({
  routes: [
    { path: '/', component: Home },
    { path: '/about', component: () => import('./pages/About.vue') },
    { path: '/users/:id', component: () => import('./pages/User.vue') },
    { path: '/*', component: () => import('./pages/NotFound.vue') },
  ],
})

createApp(App).use(router).mount('#app')
```

A component can be given directly (`Home`) or as a function that imports it. The function form makes the page a separate chunk, loaded on first visit.

## Show the page

```vue
<!-- App.vue -->
<script setup lang="ts">
import { Link, View } from 'wouter-vue'
</script>

<template>
  <nav>
    <Link href="/" active-class="active">Home</Link>
    <Link href="/about" active-class="active">About</Link>
  </nav>
  <View />
</template>
```

`<View>` renders the component of the matched route. `<Link>` renders an `<a>` that navigates without a page reload, and gets `active-class` while its page is open.

## Read the URL

```vue
<!-- pages/User.vue -->
<script setup lang="ts">
import { useParams } from 'wouter-vue'

const params = useParams()
</script>

<template>
  <h1>User {{ params.id }}</h1>
</template>
```

That is the whole setup. Next: [how routes match](/guide/routes).

## How it fits together

- **The router owns the state.** It reads the URL once and matches it against the table once per navigation. Components only read the result.
- **A location is where the URL lives.** It is the History API by default. A hash location (`/#/page`) and an in-memory one (for SSR and tests) are separate imports, so you only ship the one you use.
- **Everything is reactive.** `useLocation()`, `useParams()` and the rest return refs, so they work in templates, `computed` and `watch`.
