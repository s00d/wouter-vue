# Quick start

From an empty folder to a running and deployed app in ten minutes. Every step below is a command to run or a file to write; the result is a small app with pages, links, params, a nested layout, a lazy page and a 404.

## 1. Create a project

You need [Node.js](https://nodejs.org) 22.12 or newer. Create a Vue + TypeScript project with Vite and install its dependencies:

```sh
npm create vite@latest my-app -- --template vue-ts
cd my-app
npm install
```

Then add the router:

```sh
npm install wouter-vue
```

The template comes with a demo component. Remove it, you will write your own pages:

```sh
rm src/components/HelloWorld.vue
```

## 2. Write the pages

A page is an ordinary Vue component. Create a folder `src/pages` with four of them:

```vue
<!-- src/pages/Home.vue -->
<template>
  <h1>Home</h1>
  <p>Welcome! Open a user from the menu.</p>
</template>
```

```vue
<!-- src/pages/Users.vue -->
<script setup lang="ts">
import { Link } from 'wouter-vue'
</script>

<template>
  <h1>Users</h1>
  <ul>
    <li v-for="id in [1, 2, 3]" :key="id">
      <Link :href="`/users/${id}`">User {{ id }}</Link>
    </li>
  </ul>
</template>
```

```vue
<!-- src/pages/User.vue -->
<script setup lang="ts">
import { useParams } from 'wouter-vue'

// params of the matched route: { id: '2' } for /users/2
const params = useParams()
</script>

<template>
  <h1>User {{ params.id }}</h1>
</template>
```

```vue
<!-- src/pages/NotFound.vue -->
<script setup lang="ts">
import { Link } from 'wouter-vue'
</script>

<template>
  <h1>Page not found</h1>
  <Link href="/">Back home</Link>
</template>
```

## 3. Describe the routes

The route table maps URL patterns to pages. Put it in its own file:

```ts
// src/router.ts
import { createRouter } from 'wouter-vue'
import Home from './pages/Home.vue'
import NotFound from './pages/NotFound.vue'

export const router = createRouter({
  routes: [
    { path: '/', component: Home },
    // a function is a lazy page: its own chunk, loaded on the first visit
    { path: '/users', component: () => import('./pages/Users.vue') },
    // :id is a param; (\d+) accepts digits only
    { path: '/users/:id(\\d+)', component: () => import('./pages/User.vue') },
    // anything else
    { path: '/*', component: NotFound },
  ],
})
```

Routes match by how specific they are, not by their order: `/users/2` goes to `/users/:id`, `/users/abc` (not digits) falls through to `/*`.

## 4. Install the router

Replace `src/main.ts`:

```ts
// src/main.ts
import { createApp } from 'vue'
import App from './App.vue'
import { router } from './router'
import './style.css'

createApp(App).use(router).mount('#app')
```

And `src/App.vue`: a menu of links, and `<View>` where the current page goes:

```vue
<!-- src/App.vue -->
<script setup lang="ts">
import { Link, View } from 'wouter-vue'
</script>

<template>
  <nav>
    <Link href="/" active-class="active">Home</Link>
    <!-- prefix: also active on the pages under it, /users/2 -->
    <Link href="/users" active-class="active" prefix>Users</Link>
    <Link href="/nowhere">Broken link</Link>
  </nav>
  <main>
    <View />
  </main>
</template>

<style>
nav {
  display: flex;
  gap: 1rem;
}
.active {
  font-weight: bold;
}
</style>
```

## 5. Run it

```sh
npm run dev
```

Open the URL it prints (`http://localhost:5173`). Click through the menu: the page changes without a reload, the link of the open section is bold, `/users/2` shows its param, and the broken link shows the 404 page. Back and Forward work, and so does reloading on any URL.

## 6. Add a nested layout

A route with `children` renders its own component, which places the child page with one more `<View>`. Add a settings section with two tabs:

```vue
<!-- src/pages/Settings.vue -->
<script setup lang="ts">
import { Link, View } from 'wouter-vue'
</script>

<template>
  <h1>Settings</h1>
  <Link href="/settings" active-class="active">Profile</Link> |
  <Link href="/settings/password" active-class="active">Password</Link>
  <View />
</template>
```

```vue
<!-- src/pages/Profile.vue -->
<template><p>Your profile.</p></template>
```

```vue
<!-- src/pages/Password.vue -->
<template><p>Change your password.</p></template>
```

Add the route to the table, before the catch-all:

```ts
// src/router.ts, in routes
{
  path: '/settings',
  component: () => import('./pages/Settings.vue'),
  children: [
    { path: '', component: () => import('./pages/Profile.vue') },
    { path: 'password', component: () => import('./pages/Password.vue') },
  ],
},
```

And a link to the menu in `App.vue`: `<Link href="/settings" active-class="active" prefix>Settings</Link>`. The layout stays on screen while you switch tabs; only the inner `<View>` changes.

## 7. Navigate from code

`useLocation()` gives the current path and a function to go elsewhere, for example after a form is sent:

```vue
<script setup lang="ts">
import { useLocation } from 'wouter-vue'

const [path, navigate] = useLocation()
const save = () => {
  // …save the data, then:
  navigate('/users')
}
</script>
```

## 8. Build and deploy

```sh
npm run build
npm run preview
```

`build` writes the app to `dist/`; `preview` serves that folder to check it. Upload `dist/` to any static host. Two settings matter:

- **Every URL must serve `index.html`.** A direct visit to `/users/2` asks the server for that path. Turn on the "SPA fallback" or "rewrite to index.html" option of your host. On GitHub Pages, copy `dist/index.html` to `dist/404.html`. If you cannot change the server, use [hash URLs](/guide/locations) (`/#/users/2`).
- **A site in a subfolder needs a base.** For `https://example.com/my-app/`, set `base: '/my-app/'` in `vite.config.ts` and pass the same base to the router: `createRouter({ routes, base: import.meta.env.BASE_URL.replace(/\/$/, '') })`.

## 9. Optional: routes from files

Instead of writing the table, let the [Vite plugin](/guide/file-routes) build it from file names. Add it to `vite.config.ts`:

```ts
// vite.config.ts
import vue from '@vitejs/plugin-vue'
import { defineConfig } from 'vite'
import pages from 'wouter-vue/vite'

export default defineConfig({
  plugins: [vue(), pages()],
})
```

Name the files in `src/pages` after their URLs: `Home.vue` becomes `index.vue`, `Users.vue` becomes `users/index.vue`, `User.vue` becomes `users/[id].vue` and `NotFound.vue` becomes `[...all].vue`. Then take the table from the plugin:

```ts
// src/router.ts
import { createRouter } from 'wouter-vue'
import routes from 'virtual:wouter-pages'

export const router = createRouter({ routes })
```

For its type, add `"wouter-vue/pages"` to `compilerOptions.types` in `tsconfig.app.json`. A new file in `src/pages` is a new page, also while `npm run dev` runs. The generated table is flat: keep a hand-written table for nested layouts like the settings above.

## Where next

- [Routes](/guide/routes): patterns, nested routes, typed fields on records.
- [Links and navigation](/guide/links): active links, redirects, scroll, guards.
- [Params and query](/guide/params): `useParams`, `useSearchParams`.
- [Server rendering](/guide/ssr): the same app rendered on the server.
