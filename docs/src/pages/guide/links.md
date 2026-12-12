# Links and navigation

## Link

```vue
<Link href="/about">About</Link>
```

`<Link>` renders an `<a>` with a real `href`, so open-in-new-tab, copy-link and crawlers keep working. A plain click navigates without a page reload. Ctrl/⌘-click, middle click and `target="_blank"` are left to the browser.

All attributes go to the `<a>`. `to` is an alias of `href`.

| Prop           | Meaning                                         |
| -------------- | ----------------------------------------------- |
| `href` / `to`  | Target path, relative to the router base        |
| `replace`      | Replace the history entry instead of adding one |
| `state`        | `history.state` for the new entry               |
| `active-class` | Class added while the link is active            |
| `prefix`       | Also active on pages under the target           |
| `as-child`     | Put the link behavior on the child element      |

## Active links

A link is active when the current path equals its target (trailing slash ignored). It then gets `active-class` and `aria-current="page"`. The slot also receives `active`:

```vue
<Link href="/inbox" active-class="selected" v-slot="{ active }">
  Inbox <Badge v-if="!active" />
</Link>
```

For a menu section, add `prefix`: the link stays active on every page below it.

```vue
<!-- active on /users, /users/7 and /users/7/posts, not on /users-archive -->
<Link href="/users" prefix active-class="on">Users</Link>
```

On a parent page `aria-current` is `"true"`, and on the page itself it is `"page"`. That is what screen readers expect.

Active state is cheap. A navigation updates only the links whose state changed, whether you have ten links or a thousand.

## Your own element

`as-child` passes `href`, the click handler and the active class to the single element inside:

```vue
<Link href="/settings" as-child active-class="on">
  <MyButton>Settings</MyButton>
</Link>
```

## Cancel a click

Listen to `@click` and call `preventDefault()`. The link will not navigate:

```vue
<script setup lang="ts">
import { ref } from 'vue'
import { Link } from 'wouter-vue'

const unsaved = ref(false)
const leave = (e: MouseEvent) => {
  if (unsaved.value && !window.confirm('Leave?')) e.preventDefault()
}
</script>

<template>
  <Link href="/editor" @click="leave">Editor</Link>
</template>
```

## Navigate from code

```ts
import { useLocation } from 'wouter-vue'

const [path, navigate] = useLocation()

navigate('/users/1')
navigate('/login', { replace: true })
navigate('/checkout', { state: { from: path.value } })
```

`path` is a ref to the current path. Outside components, use the router you created: `router.navigate('/x')`.

## Redirect

`<Redirect>` navigates as soon as it is rendered, with `replace` if you ask:

```vue
<Redirect v-if="!user" to="/login" replace />
```

It also works as a route component, for old URLs:

```ts
import { h } from 'vue'
import { Redirect } from 'wouter-vue'

const routes = [
  { path: '/old-users', component: { render: () => h(Redirect, { to: '/users', replace: true }) } },
]
```

During server rendering it does not navigate. It reports the target in `router.redirectTo`, so the server can answer with a 302. See [SSR](/guide/ssr).

## Guarding pages

There are no global navigation guards. Put the check in a layout and redirect from there. It is plain Vue code, and it runs only for the pages it wraps:

```vue
<!-- AdminLayout.vue -->
<script setup lang="ts">
import { Redirect, View } from 'wouter-vue'
import { useUser } from '../user'

const user = useUser()
</script>

<template>
  <Redirect v-if="!user.isAdmin" to="/login" replace />
  <View v-else />
</template>
```

## Scroll to top

The browser keeps the scroll position on in-app navigation. To start each page at the top:

```ts
import { watch } from 'vue'
import { useLocation } from 'wouter-vue'

const [path] = useLocation()
// Back/Forward: let the browser restore the old position. The flag lives
// until the watcher below has run (it is queued before this microtask).
let back = false
addEventListener('popstate', () => {
  back = true
  queueMicrotask(() => (back = false))
})
watch(path, () => {
  if (!back && !location.hash) scrollTo({ top: 0 })
})
```
