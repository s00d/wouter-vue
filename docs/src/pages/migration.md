# Migrating from v1

Version 2 is a rewrite. The ideas are the same, but the API is smaller, and a route table replaces `<Switch>`. Most apps migrate in under an hour.

## At a glance

| v1                                                                               | v2                                                                                   |
| -------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------ |
| `<Router base hook ssrPath>`                                                     | `createRouter({ routes, base, location })` + `app.use(router)`                       |
| `<Switch>` + `<Route>` list                                                      | route table + `<View>`                                                               |
| `<Route nest>`                                                                   | `children` in the table + `<View>` in the layout                                     |
| `<AnimatedSwitch>`                                                               | `<View v-slot="{ Component }">` + `<Transition>`                                     |
| `hook={useHashLocation}`                                                         | `location: hash()` from `wouter-vue/hash`                                            |
| `memoryLocation()`                                                               | `memory()` from `wouter-vue/memory`                                                  |
| `ssrPath="/x"`                                                                   | `location: memory('/x')`                                                             |
| `const [ok, params] = useRoute(p)`                                               | `const params = useMatch(p)`, a ref: `params.value` is `null` when it does not match |
| `<Route data>`, `useRouteData()`                                                 | fields on the route record, `route` in `<View>`'s slot                               |
| `vite-plugin-routes`                                                             | `wouter-vue/vite`                                                                    |
| `ssrContext` prop                                                                | `router.redirectTo`                                                                  |
| `ssrSearch`                                                                      | the query in `memory('/x?q=1')`                                                      |
| `memoryLocation({ path, searchPath, record })`                                   | `memory(url)`, with `history` and `reset()`                                          |
| `wouter-vue/use-browser-location`, `use-hash-location`, `memory-location`, `ssr` | `wouter-vue`, `wouter-vue/hash`, `wouter-vue/memory`; `createSSRRouter` is gone      |
| `useHistoryState()`                                                              | `history.state`                                                                      |
| `hrefs` prop                                                                     | `href()` of a custom `Location`                                                      |
| `parser`, RegExp paths, `<Switch location>`                                      | removed                                                                              |

`useLocation()`, `useParams()` and `useSearch()` work as before. These changed:

- `<Link>` slot: `{ isActive }` → `{ active }`. `classFn` and `className` → `active-class` and `class`.
- `<Redirect>` takes `to`, `replace` and `state` (`href` is gone).
- `<Route>` needs a `path` (a catch-all is `path="/*"`), and its `component` gets no `params` prop: read them with `useParams()`.
- The wildcard param: `splat` → `*`, or a name of your own with `/*rest`.
- `setSearchParams(fn)`: pass a value built from the current one: `const next = new URLSearchParams(query.value); next.set('page', '5'); set(next)`.

## Router setup

```vue
<!-- v1: App.vue -->
<Router base="/app">
  <Switch>
    <Route path="/" :component="Home" />
    <Route path="/users/:id" :component="User" />
    <Route :component="NotFound" />
  </Switch>
</Router>
```

```ts
// v2: main.ts
const router = createRouter({
  base: '/app',
  routes: [
    { path: '/', component: Home },
    { path: '/users/:id', component: User },
    { path: '/*', component: NotFound },
  ],
})
createApp(App).use(router).mount('#app')
```

```vue
<!-- v2: App.vue -->
<View />
```

## Order no longer matters

In v1 `<Switch>` picked the first route that matched, so the order decided which route won. In v2 a static segment beats a param, and a param beats a wildcard, whatever the order. Routes that relied on the order to put a param before a static path now resolve to the static one. See [Which route wins](/guide/routes#which-route-wins).

## Nested routes

```vue
<!-- v1 -->
<Route path="/settings" nest>
  <Route path="/profile" :component="Profile" />
</Route>
```

```ts
// v2
{ path: '/settings', component: SettingsLayout, children: [
  { path: 'profile', component: Profile },
] }
```

`SettingsLayout` renders a `<View />` where the child goes.

## Requirements

- Vue 3.5+, Vite 7+ for the plugin, Node 22.12+ for builds.
- The package is ESM only. CommonJS `require` is not supported.
