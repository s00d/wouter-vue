import { createApp, createSSRApp } from 'vue'
import { createRouter, type Location } from 'wouter-vue'
import routes from 'virtual:wouter-pages'
import App from './App.vue'
import DocPage from './DocPage.vue'
import './style.css'

/** The same app for the browser and for prerendering; only the location differs. */
export function createDocs(location?: Location, hydrate = true) {
  const router = createRouter({
    routes,
    location,
    base: import.meta.env.BASE_URL.replace(/\/$/, ''),
  })
  const app = (hydrate ? createSSRApp : createApp)(App)
  app.use(router).component('DocPage', DocPage)
  return { app, router }
}
