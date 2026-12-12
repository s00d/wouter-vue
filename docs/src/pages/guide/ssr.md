# Server rendering

On the server each request gets its own app and router, with an in-memory location set to the request URL.

## Render a request

```ts
// entry-server.ts
import { createSSRApp } from 'vue'
import { renderToString } from 'vue/server-renderer'
import { createRouter } from 'wouter-vue'
import { memory } from 'wouter-vue/memory'
import App from './App.vue'
import { routes } from './routes'

export async function render(url: string) {
  const router = createRouter({ routes, location: memory(url) })
  const app = createSSRApp(App).use(router)
  const html = await renderToString(app)
  return { html, redirect: router.redirectTo }
}
```

```ts
// server.ts (Express 5; in Express 4 the path is '*')
app.get('/{*path}', async (req, res) => {
  const { html, redirect } = await render(req.originalUrl)
  if (redirect) return res.redirect(302, redirect)
  res.send(template.replace('<!--app-->', html))
})
```

Lazy pages are loaded during rendering, so the HTML contains the full page.

## Redirects

`<Redirect>` does not navigate on the server. It stores its target in `router.redirectTo`, already with the base. Answer with a redirect instead of the HTML, as above.

## Hydrate in the browser

```ts
// entry-client.ts
import { createSSRApp } from 'vue'
import { createRouter } from 'wouter-vue'
import App from './App.vue'
import { routes } from './routes'

createSSRApp(App).use(createRouter({ routes })).mount('#app')
```

The browser router starts on the same URL, so it renders the same markup, and Vue hydrates it without mismatches.

## Static site generation

Rendering at build time is the same code, run once per page. This site works like that: [a short script](https://github.com/s00d/wouter-vue/blob/main/docs/prerender.mjs) renders each page and writes `page.html` files, plus `404.html`. Every URL then works on any static host, even without JavaScript.

```js
import { mkdirSync, writeFileSync } from 'node:fs'

for (const path of paths) {
  const { html } = await render(path)
  mkdirSync(`dist${path}`, { recursive: true })
  // a function: `$&` and friends in the page are not replacement patterns
  writeFileSync(
    `dist${path}/index.html`,
    template.replace('<!--app-->', () => html)
  )
}
```
