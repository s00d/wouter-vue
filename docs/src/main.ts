import { createDocs } from './app'

// a static host serves /guide/routes.html too: show the clean URL to the router
if (location.pathname.endsWith('.html'))
  history.replaceState(
    history.state,
    '',
    location.pathname.replace(/(index)?\.html$/, '') + location.search + location.hash
  )

const el = document.getElementById('app') as HTMLElement
// Hydrate the prerendered HTML of this very URL. A host may answer an unknown
// URL with another page (404.html, index.html): then render from scratch.
const { app } = createDocs(undefined, el.dataset.url === location.pathname)
app.mount(el)
