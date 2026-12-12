# Locations and base

A location is where the router reads and writes the URL. You pick one when you create the router.

## Browser history (default)

```ts
createRouter({ routes })
```

URLs look like `/users/7`. Your server has to answer every app URL with `index.html`. Most hosts do this with one setting, often called an "SPA fallback" or "rewrite to index.html".

The router follows any `history.pushState` call, so URL changes made by other code are picked up too.

## Hash

```ts
import { hash } from 'wouter-vue/hash'

createRouter({ routes, location: hash() })
```

URLs look like `/#/users/7`. No server setup is needed, so it fits static hosting without rewrites and files opened from disk. `<Link>` writes `href="#/users/7"` for you.

## Memory

```ts
import { memory } from 'wouter-vue/memory'

const location = memory('/users/7')
createRouter({ routes, location })

location.navigate('/about')
location.history // ['/users/7', '/about']
location.reset() // back to '/users/7'
```

The URL lives in a variable. Use it for server rendering, tests, and widgets that should not touch the address bar.

## Base path

If the app lives under a sub-path, set `base`. Routes, links and `useLocation()` stay relative to it:

```ts
createRouter({ routes, base: '/app' })
```

```vue
<Link href="/users">Users</Link>
<!-- href="/app/users" -->
```

Outside the base, no route matches. To link outside the app, start the path with `~`:

```vue
<Link href="~/logout">Log out</Link>
<!-- href="/logout" -->
```

With Vite, reuse its base: `base: import.meta.env.BASE_URL.replace(/\/$/, '')`.

## Your own location

A location is a small object. You can write one for anything that holds a path, such as a store or a native shell:

```ts
import { shallowRef } from 'vue'
import type { Location } from 'wouter-vue'

const path = shallowRef('/')
const search = shallowRef('')

const custom: Location = {
  path, // decoded, except '%' and reserved escapes, as the built-in locations
  search, // query string without '?'
  navigate: (to) => {
    // path up to the first '?', query up to '#'
    const [, p, q] = /^([^?#]*)\??([^#]*)/.exec(to)!
    path.value = decodeURI(p.replace(/%25/gi, '%2525'))
    search.value = q
  },
  // href: (to) => ...      // optional: how links write their href
}
```
