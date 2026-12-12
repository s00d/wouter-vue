# Vue DevTools

wouter-vue shows up in [Vue DevTools](https://devtools.vuejs.org/) like Vue Router does: a **Routes** inspector, a timeline of navigations, and routing tags in the component tree. It works with the browser extension and with the Vite plugin, with nothing to set up.

The integration loads only in development, as a separate chunk. A production build does not contain it: the size of the router stays the same.

## Open it

The browser extension: open the browser's developer tools, tab **Vue**.

Or as an overlay in the page, with the Vite plugin:

```bash
npm install -D vite-plugin-vue-devtools
```

```ts
// vite.config.ts
import vue from '@vitejs/plugin-vue'
import { defineConfig } from 'vite'
import devtools from 'vite-plugin-vue-devtools'

export default defineConfig({
  plugins: [vue(), devtools()],
})
```

Run `npm run dev` and press <kbd>Alt</kbd> + <kbd>Shift</kbd> + <kbd>D</kbd>, or click the Vue button at the bottom of the page. The wouter-vue inspector is in the sidebar.

## Routes inspector

The route table as a tree, with the full path of every record. Tags show the state of each one:

- `exact`: renders the current page
- `active`: a layout of the current page
- `lazy`: a loader, `() => import(…)`, loaded on the first visit
- `catch-all`: a `*` pattern
- your own `name` field, if a record has one

![Routes inspector: the route table and the current location](../../assets/devtools/inspector.png)

The first node, **Current location**, holds the router state:

- **location**: `path`, `search`, `base` and the `href` of the current URL. `path` and `search` can be edited: press Enter and the app navigates there.
- **match**: the params and the matched records, from the outer layout to the page.
- **active links**: how many `isActive()` flags exist (one per `<Link>` target and per your own calls), and which are on.

## Search by URL

Type a path into the search field, such as `/users/7`: the inspector keeps the records that match it and tags them `matches`. It answers "which route takes this URL?" without leaving the page. Plain text, such as `keys`, filters by path.

Select a record to see its pattern, full path, param names, component, layout, children and your own fields (`title`, guards…).

![Search by URL: /users/7 matches /users/:id](../../assets/devtools/inspector-search.png)

## Timeline

The **Timeline** tab of the inspector lists navigations as they happen. Click ● to record. Each event shows the URL and how the app got there:

- `push`, `replace`: `navigate()`, `<Link>`
- `redirect`: a `<Redirect>`
- `history`: Back and Forward, or `history.pushState` called by other code
- `· catch-all`, `· no match`: the URL fell through to `/*`, or matched nothing (shown as warnings)

The details hold `from`, `to`, the params and the matched records. A lazy page adds a `Loaded` event when its code arrives, with the time it took, or `Failed to load` with the error.

![Timeline: push, a lazy page loaded, a redirect, a catch-all, Back](../../assets/devtools/timeline.png)

## Component tree

Routing components get tags:

- `<View>`: the route it renders
- `<Link>`: its target, green when exactly active, blue when active as a prefix
- `<Route>`: its pattern, green when it matches

Select any component of the app and its state has a **Routing** section: the current route, and for `<View>`, `<Link>` and `<Route>` what they render, link to or match.

![Component tree with routing tags and the Routing state of a View](../../assets/devtools/components.png)

## Several routers

Each app with its own router (a widget, a micro-frontend, the live demo on the home page of these docs) gets its own inspector and timeline layer, numbered: **Routes 1**, **Navigations 1**.

## In production

Off by default, like Vue's own DevTools support. To keep it in a production build, set Vue's flag:

```ts
// vite.config.ts
export default defineConfig({
  define: { __VUE_PROD_DEVTOOLS__: 'true' },
})
```

Then the integration (about 23 KB gzip, with `@vue/devtools-api`) is downloaded only by visitors who have the Vue DevTools extension; everyone else gets nothing extra.

**These docs are built this way.** With the [extension](https://devtools.vuejs.org/getting-started/installation) installed, open the browser's developer tools on this site, tab **Vue**: you see the router of the docs, and on the home page a second one, **Routes 1**, for the live demo.
