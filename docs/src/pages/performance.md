# Performance

The numbers come from `pnpm bench` in the repository. The setup:

- **The same app for every router:** 1000 routes (every tenth with a param) plus a catch-all, 100 links on screen, and a page that renders its params.
- **Each router is used the way its docs show.**
- **Results are checked before timing.** In the navigate and mount scenarios every router must render the same page and the same active links, otherwise the run fails. In the resolve scenario wouter-vue 2 and vue-router must return the same route and params.
- **Environment:** production build of Vue 3.5, Node 22 with happy-dom as the DOM (not a browser), Apple M1 Max, median (p50).

## Results

| Scenario                                                    | wouter-vue 2 | vue-router 5 | wouter-vue 1 |
| ----------------------------------------------------------- | ------------ | ------------ | ------------ |
| Create a router with 1000 routes                            | **0.29 ms**  | 2.14 ms      | —            |
| Resolve 83 URLs (v1: its matcher in a `<Switch>`-like scan) | **20 µs**    | 1.83 ms      | 18.1 ms      |
| Navigate to another page                                    | **2.0 µs**   | 67 µs        | 862 µs       |
| Navigate, the active link moves                             | **12 µs**    | 119 µs       | 857 µs       |
| Mount the app (100 links + page)                            | **1.1 ms**   | 6.9 ms       | 1.6 ms       |
| Server-render one request                                   | **0.49 ms**  | 8.1 ms       | —            |

What the scenarios measure:

- **Navigate** times the whole path: the URL changes, then Vue renders the new page and updates the links.
- **vue-router does more per navigation:** it runs an async guard pipeline and resolves every `RouterLink` against the table.
- **Server render** includes creating the router for the request, as an SSR server does.

## Size

Minified and gzipped with production defines and Vue excluded, as your bundler would include it (`pnpm --filter bench size`):

| Import                                  | wouter-vue 2 | wouter-vue 1 | vue-router 5 |
| --------------------------------------- | ------------ | ------------ | ------------ |
| Typical app: router, view, link, params | **2.4 KB**   | 6.0 KB       | 10.0 KB      |
| Everything in the main entry            | **2.8 KB**   | 6.5 KB       | 10.8 KB      |

Optional wouter-vue 2 entries:

| Import            | gzip   |
| ----------------- | ------ |
| `memory` location | 0.3 KB |
| `hash` location   | 0.4 KB |

The package is ESM only, has no side effects and no dependencies, so you pay only for what you import.

## Why it is fast

**Matching is a tree walk.** Routes are stored in a tree by path segment. A static segment is a direct lookup, so static routes cost the depth of the URL, not the number of routes. Params at one position are tried in order, so many competing param patterns at the same place add to the cost.

**One match per navigation.** The router matches the URL once and shares the result. Each `<View>` re-renders only when its own level of the match changes. A change of params does not remount layouts.

**Links do not compare paths.** Each distinct link target has one shared flag. A navigation flips the flags of the old and new pages and nothing else. With 1000 links in a menu, a navigation re-renders two of them.

**No listeners per component.** The URL is read in one place, with one `popstate` listener. Links and routes only read refs.

**Small route tables in your bundle.** The [Vite plugin](/guide/file-routes) writes each page path once as a short string, and can group pages into shared chunks. With 1000 pages grouped into chunks, your main chunk grows by about 5.5 KB gzip; with the default chunk per page it is 26 KB, against 27 KB for a hand-written list.
