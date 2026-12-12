// The sidebar, prev/next links, page titles and the list of pages to prerender.
export const nav = [
  {
    title: 'Guide',
    pages: [
      { path: '/guide/quick-start', title: 'Quick start' },
      { path: '/guide/getting-started', title: 'Getting started' },
      { path: '/guide/routes', title: 'Routes' },
      { path: '/guide/links', title: 'Links and navigation' },
      { path: '/guide/params', title: 'Params and query' },
      { path: '/guide/file-routes', title: 'File-based routes' },
      { path: '/guide/locations', title: 'Locations and base' },
      { path: '/guide/ssr', title: 'Server rendering' },
      { path: '/guide/devtools', title: 'Vue DevTools' },
    ],
  },
  {
    title: 'Reference',
    pages: [
      { path: '/api', title: 'API' },
      { path: '/performance', title: 'Performance' },
      { path: '/migration', title: 'Migrating from v1' },
    ],
  },
]

export const pages = nav.flatMap((s) => s.pages)

export const titleOf = (path: string) => {
  if (path === '/') return 'wouter-vue — tiny, fast router for Vue 3'
  const page = pages.find((p) => p.path === path)
  return `${page ? page.title : 'Not found'} · wouter-vue`
}
