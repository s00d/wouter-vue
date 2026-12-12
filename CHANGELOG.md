# Changelog

## Unreleased

### Changed

- With `__VUE_PROD_DEVTOOLS__` in a production build, the DevTools integration is downloaded only when the Vue DevTools extension is present, not by every visitor.

## 2.1.0

### Added

- Vue DevTools integration, loaded in development only (a separate chunk; production builds are unchanged in size):
  - **Routes** inspector: the route table with full paths and `exact` / `active` / `lazy` / `catch-all` tags, search by text or by URL (`/users/7` tags the records it matches), record details, and a **Current location** node with the location, the match and the active `isActive()` flags; `path` and `search` are editable and navigate.
  - **Navigations** timeline: every navigation with its kind (`push`, `replace`, `redirect`, `history` for Back/Forward), `from` / `to`, params and matched records; catch-all and unmatched URLs as warnings; load time or error of lazy pages.
  - Component tree: tags on `<View>` (the route it renders), `<Link>` (target, active state) and `<Route>` (pattern, match), and a **Routing** section in the state of every component.
- `@vue/devtools-api` dependency, as in vue-router.
- Injection keys have descriptions (`Symbol(wouter-vue depth)`…), readable in DevTools.

## 2.0.1

### Fixed

- Vite plugin: the dev server failed with `Failed to resolve import ".../src/pages"` for file-based routes. The pages folder is now watched only by `vite build --watch`; the dev server already tracks pages itself.

## 2.0.0

A rewrite focused on size, speed and a smaller API. See the [migration guide](https://s00d.github.io/wouter-vue/migration).

### Breaking

- A route table replaces `<Switch>`: `createRouter({ routes, base, location })` + `app.use(router)` and `<View>`. `<Router>` is removed.
- Matching is by specificity (static > param > wildcard); params at the same position are tried in definition order.
- Nested routes use `children` and a `<View>` in the layout; `<Route nest>` is removed.
- `<AnimatedSwitch>` is removed: wrap `<View v-slot="{ Component }">` in `<Transition>`.
- Locations: `hash()` from `wouter-vue/hash`, `memory()` from `wouter-vue/memory`; `ssrPath` becomes `location: memory(url)`.
- `useRoute(pattern)` is renamed `useMatch(pattern)`. Route data lives on the route record; `useRouteData()` is removed.
- The Vite plugin moves to `wouter-vue/vite`.
- No dependencies (`path-to-regexp` and `mitt` are gone). Patterns: `/:p`, `/:p?`, `/:p(regex)`, `/*rest`.
- ESM only. Requires Vue 3.5+, Vite 7+ for the plugin, Node 22.12+ for builds.

### Added

- `<Link prefix>`: active under its target too, with `aria-current="true"` for ancestors.
- `router.resolve()`, `router.href()`, `router.isActive()`.
- Vite plugin: `chunk` option to group pages into shared chunks; route table updates in every Vite environment (client and SSR) when pages are added or removed.

### Performance

- About 2.8 KB gzip for the main entry (v1: 6.5 KB, vue-router 5: 10.8 KB).
- Route lookup is a tree walk; navigation re-renders only the links whose state changes.
