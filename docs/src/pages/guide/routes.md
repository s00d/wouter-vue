# Routes

A route is an object with a `path` and a `component`. You can add any other fields — a title, an icon, a permission — and read them later from the matched route.

```ts
const routes = [
  { path: '/', component: Home, title: 'Home' },
  { path: '/users/:id', component: User, title: 'User' },
]
```

## Path patterns

| Pattern        | Matches                       | Params                |
| -------------- | ----------------------------- | --------------------- |
| `/about`       | `/about`, `/About`, `/about/` | —                     |
| `/users/:id`   | `/users/42`                   | `{ id: '42' }`        |
| `/blog/:page?` | `/blog`, `/blog/2`            | `{}`, `{ page: '2' }` |
| `/n/:id(\d+)`  | `/n/12`, not `/n/ab`          | `{ id: '12' }`        |
| `/docs/*rest`  | `/docs/a/b`                   | `{ rest: 'a/b' }`     |
| `/*`           | anything                      | `{ '*': '...' }`      |

Matching ignores letter case and a trailing slash. Params are fully decoded: `/users/J%C3%BCrgen` gives `{ id: 'Jürgen' }`, `/q/a%2Fb` gives `{ q: 'a/b' }`. In `router.path`, `%` and reserved characters such as `/` and `?` stay encoded, so a segment boundary is never ambiguous.

## Which route wins

The order of the table does not matter for different kinds of segments. At each segment the router tries:

1. a static segment (`/users/new`),
2. then params, in the order you defined them (`/users/:id`),
3. then a rest wildcard (`/users/*`).

So `/users/new` always beats `/users/:id`, and a `/*` catch-all never shadows anything. If a branch fails deeper down, the router steps back and tries the next one:

```ts
const routes = [
  { path: '/files/:name/edit' },
  { path: '/files/:dir/:name' }, // `/files/a/b` lands here
]
```

## 404 page

Add a catch-all. It only matches when nothing else does:

```ts
{ path: '/*', component: () => import('./NotFound.vue') }
```

## Nested routes and layouts

A route with `children` is a layout: it renders its own `<View>`, and the matched child appears there. Child paths are relative to the parent. An empty path is the index page.

```ts
const routes = [
  {
    path: '/settings',
    component: SettingsLayout,
    children: [
      { path: '', component: Profile }, // /settings
      { path: 'security', component: Security }, // /settings/security
      { path: 'keys/:id', component: Key }, // /settings/keys/7
    ],
  },
]
```

```vue
<!-- SettingsLayout.vue -->
<script setup lang="ts">
import { Link, View } from 'wouter-vue'
</script>

<template>
  <aside>
    <Link href="/settings" active-class="on">Profile</Link>
    <Link href="/settings/security" active-class="on">Security</Link>
  </aside>
  <View />
</template>
```

When you go from `/settings` to `/settings/security`, the layout stays mounted. Only the inner `<View>` switches its page.

## Lazy pages

Give a function instead of a component, and the page becomes its own chunk:

```ts
{ path: '/reports', component: () => import('./Reports.vue') }
```

The component is loaded once and cached. `<View>` works with `<Suspense>` if you want a loading state.

## Transitions and keep-alive

`<View>` gives you the page component in its slot, so you can wrap it like in vue-router:

```vue
<View v-slot="{ Component, route }">
  <Transition name="fade" mode="out-in">
    <KeepAlive>
      <component :is="Component" :key="route?.path" />
    </KeepAlive>
  </Transition>
</View>
```

`route` is the matched record, with your own fields:

```vue
<View v-slot="{ Component, route }">
  <h1>{{ route?.title }}</h1>
  <component :is="Component" />
</View>
```

To type your fields, describe the record and pass it to `createRouter` and `useRouter`:

```ts
// router.ts
import { createRouter, type RouteRecord } from 'wouter-vue'
import { routes } from './routes' // your route table

export interface Page extends RouteRecord {
  title: string
}

export const router = createRouter<Page>({ routes })
```

```ts
// in a component
import { computed } from 'vue'
import { useRouter } from 'wouter-vue'
import type { Page } from './router'

const router = useRouter<Page>()
const title = computed(() => router.match.value?.chain.at(-1)?.title) // string | undefined
```

## Routes without a table

For a small widget, or a part of a page, you can match inline with `<Route>`:

```vue
<Route path="/users/:id" v-slot="{ params }">
  <UserCard :id="params.id" />
</Route>
<Route path="/about" :component="About" />
```

`<Route>` renders when its pattern matches the current path, and nothing otherwise. Prefer the table for whole pages: it matches once per navigation, while every `<Route>` matches on its own.
