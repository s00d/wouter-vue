# API

Everything is imported from `wouter-vue`, except locations and the Vite plugin, which have their own entry points.

## createRouter

```ts
function createRouter(options?: {
  routes?: RouteRecord[]
  location?: Location // default: browser()
  base?: string // e.g. '/app'
}): Router
```

```ts
interface Router {
  path: ComputedRef<string> // current path, relative to base
  match: ComputedRef<Match | null> // matched route, once per navigation
  location: Location
  base: string
  navigate(to: string, options?: { replace?: boolean; state?: unknown }): void
  href(to: string): string // value for an href attribute
  resolve(path: string): Match | null // match without navigating
  isActive(to: string, prefix?: boolean): Ref<boolean>
  redirectTo?: string // set by <Redirect> during SSR
  install(app: App): void
}
```

`app.use(router)` makes it available to components. When the last app using it unmounts, the router stops following the location.

## RouteRecord

```ts
interface RouteRecord {
  path: string
  component?: Component | (() => Promise<unknown>)
  children?: RouteRecord[]
  [key: string]: unknown // your own data: title, icon, roles…
}

// A function `component` is always a loader (`() => import(...)`), as in
// vue-router. Wrap a functional component in an object: { render: () => ... }

interface Match {
  params: Record<string, string>
  chain: RouteRecord[] // from the outermost layout to the page
}
```

## Components

### `<View>`

Renders the matched component at its nesting level. Slot: `{ Component, route }`.

### `<Link>`

| Prop           | Type      |                              |
| -------------- | --------- | ---------------------------- |
| `href`, `to`   | `string`  | target path                  |
| `replace`      | `boolean` | replace the history entry    |
| `state`        | `unknown` | history state                |
| `active-class` | `string`  | class while active           |
| `prefix`       | `boolean` | also active under the target |
| `as-child`     | `boolean` | apply to the child element   |

Slot: `{ active }`. Emits `click`. Call `preventDefault()` in it to cancel the navigation.

### `<Route>`

| Prop        | Type                                    |                                                                              |
| ----------- | --------------------------------------- | ---------------------------------------------------------------------------- |
| `path`      | `string`                                | pattern                                                                      |
| `component` | `Component \| (() => Promise<unknown>)` | rendered on match (or use the slot); a function is a loader, as in the table |

Slot: `{ params }`.

### `<Redirect>`

| Prop      | Type      |                           |
| --------- | --------- | ------------------------- |
| `to`      | `string`  | target path               |
| `replace` | `boolean` | replace the history entry |
| `state`   | `unknown` | history state             |

## Composables

| Function            | Returns                                                                |
| ------------------- | ---------------------------------------------------------------------- |
| `useRouter()`       | the installed `Router`; without `app.use`, a route-less browser router |
| `useLocation()`     | `[path, navigate]`                                                     |
| `useParams()`       | `Ref<Params>` of the closest `<Route>` or the current page             |
| `useMatch(pattern)` | `Ref<Params \| null>` for one pattern                                  |
| `useSearch()`       | `Ref<string>`, query without `?`                                       |
| `useSearchParams()` | `[Ref<URLSearchParams>, setQuery]`                                     |

## Locations

```ts
import { browser } from 'wouter-vue' // History API, the default
import { hash } from 'wouter-vue/hash' // /#/path
import { memory } from 'wouter-vue/memory' // in memory: SSR, tests
```

```ts
interface Location {
  path: Ref<string> // decoded, except '%' and reserved escapes such as '%2F' and '%3F'
  search: Ref<string> // query without '?'
  navigate(to: string, options?: { replace?: boolean; state?: unknown }): void
  href?(to: string): string
}
```

`memory(url)` also has `history: string[]` and `reset()`.

## Matcher

The matcher works without Vue, for example on a server:

```ts
import { createMatcher, matchPattern } from 'wouter-vue'

createMatcher(routes).match('/users/7') // { params, chain } | null
matchPattern('/users/:id', '/users/7') // { id: '7' } | null
```

## Vite plugin

```ts
import pages from 'wouter-vue/vite'

pages({
  dir: 'src/pages', // default
  extensions: ['.vue'], // default
  chunk: (file) => undefined, // group pages into chunks; default: one per page
})
```

Import the table from `virtual:wouter-pages`. For types, add `wouter-vue/pages` to `compilerOptions.types`.
