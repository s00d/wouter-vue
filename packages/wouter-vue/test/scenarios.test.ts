/**
 * User-level scenarios: whole apps driven through clicks and history, the way
 * a real browser session goes.
 */
import { renderToString } from '@vue/server-renderer'
import { mount } from '@vue/test-utils'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createSSRApp, defineComponent, h, nextTick, onMounted } from 'vue'
import {
  createRouter,
  Link,
  Redirect,
  Route,
  type RouteRecord,
  useParams,
  useSearchParams,
  View,
} from 'wouter-vue'
import { hash } from 'wouter-vue/hash'
import { memory } from 'wouter-vue/memory'
import { traverse } from './traverse'

beforeEach(() => history.replaceState(null, '', '/'))

const page = (name: string) => defineComponent({ name, render: () => h('h1', name) })

const Nav = defineComponent({
  render: () =>
    h('nav', [
      h(Link, { href: '/', id: 'home', activeClass: 'on' }, () => 'Home'),
      h(Link, { href: '/users', id: 'users', activeClass: 'on' }, () => 'Users'),
      h(Link, { href: '/users/7?tab=posts', id: 'u7' }, () => 'User 7'),
      h(Link, { href: '/missing', id: 'missing' }, () => 'Broken'),
    ]),
})

const User = defineComponent({
  setup() {
    const params = useParams()
    const [search] = useSearchParams()
    return () => h('h1', `User ${params.value.id} ${search.value.get('tab') ?? ''}`.trim())
  },
})

const appRoutes: RouteRecord[] = [
  { path: '/', component: page('Home') },
  { path: '/users', component: page('Users') },
  { path: '/users/:id(\\d+)', component: User },
  {
    path: '/old-users',
    component: defineComponent({ render: () => h(Redirect, { to: '/users', replace: true }) }),
  },
  { path: '*', component: page('NotFound') },
]

const App = defineComponent({ render: () => h('div', [h(Nav), h('main', h(View))]) })

describe('browser app with a route table', () => {
  it('navigates by clicks, back/forward, keeps active links in sync', async () => {
    const router = createRouter({ routes: appRoutes })
    const w = mount(App, { global: { plugins: [router] }, attachTo: document.body })
    const main = () => w.find('main').text()
    const activeIds = () => w.findAll('a.on').map((a) => a.attributes('id'))

    expect(main()).toBe('Home')
    expect(activeIds()).toEqual(['home'])

    await w.find('#users').trigger('click')
    expect(location.pathname).toBe('/users')
    expect(main()).toBe('Users')
    expect(activeIds()).toEqual(['users'])

    await w.find('#u7').trigger('click')
    expect(location.search).toBe('?tab=posts')
    expect(main()).toBe('User 7 posts')
    expect(activeIds()).toEqual([])

    await w.find('#missing').trigger('click')
    expect(main()).toBe('NotFound')

    traverse('/users/7?tab=posts') // back
    await nextTick()
    expect(main()).toBe('User 7 posts')
    traverse('/users') // back
    await nextTick()
    expect(main()).toBe('Users')
    traverse('/users/7?tab=posts') // forward
    await nextTick()
    expect(main()).toBe('User 7 posts')
    w.unmount()
  })

  it('constraint routes fall through to the catch-all', async () => {
    history.replaceState(null, '', '/users/abc')
    const w = mount(App, { global: { plugins: [createRouter({ routes: appRoutes })] } })
    expect(w.find('main').text()).toBe('NotFound')
    w.unmount()
  })

  it('a redirect route lands on its target and replaces the entry', async () => {
    history.replaceState(null, '', '/old-users')
    const len = history.length
    const w = mount(App, { global: { plugins: [createRouter({ routes: appRoutes })] } })
    await nextTick()
    expect(location.pathname).toBe('/users')
    expect(history.length).toBe(len)
    expect(w.find('main').text()).toBe('Users')
    w.unmount()
  })
})

describe('nested layouts', () => {
  it('keeps the layout mounted while children change', async () => {
    let layoutMounts = 0
    const Layout = defineComponent({
      setup: () => (
        onMounted(() => layoutMounts++),
        () => h('section', [h(Link, { href: '/settings/profile', id: 'p' }), h(View)])
      ),
    })
    const routes = [
      {
        path: '/settings',
        component: Layout,
        children: [
          { path: '', component: page('Overview') },
          { path: 'profile', component: page('Profile') },
          {
            path: 'keys/:key',
            component: defineComponent({
              setup: () => {
                const p = useParams()
                return () => h('h1', `Key ${p.value.key}`)
              },
            }),
          },
        ],
      },
    ]
    const location = memory('/settings')
    const w = mount(View, { global: { plugins: [createRouter({ routes, location })] } })
    expect(w.text()).toBe('Overview')
    await w.find('#p').trigger('click')
    expect(w.text()).toBe('Profile')
    location.navigate('/settings/keys/k1')
    await nextTick()
    expect(w.text()).toBe('Key k1')
    location.navigate('/settings/keys/k2')
    await nextTick()
    expect(w.text()).toBe('Key k2')
    expect(layoutMounts).toBe(1)
  })
})

describe('hash routing', () => {
  it('renders, links and navigates through the hash', async () => {
    history.replaceState(null, '', '/index.html#/users')
    const router = createRouter({ routes: appRoutes, location: hash() })
    const w = mount(App, { global: { plugins: [router] }, attachTo: document.body })
    expect(w.find('main').text()).toBe('Users')
    expect(w.find('#u7').attributes('href')).toBe('?tab=posts#/users/7')
    await w.find('#u7').trigger('click')
    expect(location.pathname).toBe('/index.html')
    expect(location.hash).toBe('#/users/7')
    expect(w.find('main').text()).toBe('User 7 posts')
    w.unmount()
  })
})

describe('app under a base path', () => {
  it('matches inside the base, renders nothing outside', async () => {
    const location = memory('/shop/users')
    const router = createRouter({ routes: appRoutes, location, base: '/shop' })
    const w = mount(App, { global: { plugins: [router] } })
    expect(w.find('main').text()).toBe('Users')
    expect(w.find('#home').attributes('href')).toBe('/shop/')
    await w.find('#u7').trigger('click')
    expect(location.history.at(-1)).toBe('/shop/users/7?tab=posts')
    location.navigate('/elsewhere')
    await nextTick()
    expect(w.find('main').text()).toBe('')
  })
})

describe('inline <Route> without a table', () => {
  it('works with the default router', async () => {
    history.replaceState(null, '', '/p/1')
    const w = mount(() => [
      h(
        Route,
        { path: '/p/:id' },
        { default: ({ params }: { params: { id: string } }) => `post ${params.id}` }
      ),
      h(Route, { path: '/about' }, () => 'about'),
    ])
    expect(w.text()).toBe('post 1')
    history.pushState(null, '', '/about')
    await nextTick()
    expect(w.text()).toBe('about')
    w.unmount()
  })
})

describe('server rendering', () => {
  const render = async (url: string) => {
    const router = createRouter({ routes: appRoutes, location: memory(url) })
    const app = createSSRApp(App).use(router)
    return { html: await renderToString(app), router }
  }

  it('renders the matched page with links resolved', async () => {
    const { html, router } = await render('/users/3?tab=likes')
    expect(html).toContain('<h1>User 3 likes</h1>')
    expect(html).toContain('href="/users/7?tab=posts"')
    expect(html).not.toContain('class=""')
    expect(html).not.toContain('aria-current')
    expect(router.redirectTo).toBeUndefined()
    const users = (await render('/users')).html.match(/<a id="users"[^>]*>/)?.[0]
    expect(users).toContain('class="on"')
    expect(users).toContain('aria-current="page"')
  })

  it('reports redirects instead of navigating', async () => {
    const { html, router } = await render('/old-users')
    expect(router.redirectTo).toBe('/users')
    expect(html).not.toContain('Users</h1>')
  })

  it('concurrent requests do not share state', async () => {
    const [a, b] = await Promise.all([render('/users'), render('/')])
    expect(a.html).toContain('<h1>Users</h1>')
    expect(b.html).toContain('<h1>Home</h1>')
  })

  it('hydrates server HTML without mismatches', async () => {
    const { html } = await render('/users/3')
    history.replaceState(null, '', '/users/3')
    const el = document.createElement('div')
    el.innerHTML = html
    document.body.append(el)
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    const error = vi.spyOn(console, 'error').mockImplementation(() => {})
    const app = createSSRApp(App).use(createRouter({ routes: appRoutes }))
    app.mount(el)
    expect([...warn.mock.calls, ...error.mock.calls].flat().join('\n')).not.toMatch(/mismatch/i)
    warn.mockRestore()
    error.mockRestore()
    expect(el.querySelector('main')?.textContent).toBe('User 3')
    app.unmount()
    el.remove()
  })
})

describe('cost invariants', () => {
  it('rendering 500 links and routes adds no window listeners', () => {
    const router = createRouter({ routes: appRoutes }) // browser location already created
    const add = vi.spyOn(window, 'addEventListener')
    const w = mount(
      () =>
        h('div', [
          ...Array.from({ length: 500 }, (_, i) => h(Link, { href: `/x${i}` })),
          ...Array.from({ length: 500 }, (_, i) => h(Route, { path: `/x${i}` }, () => 'r')),
          h(View),
        ]),
      { global: { plugins: [router] } }
    )
    expect(add).not.toHaveBeenCalled()
    add.mockRestore()
    w.unmount()
  })

  it('a navigation re-renders only the links whose active state flipped', async () => {
    const location = memory('/p0')
    const renders = new Map<number, number>()
    const links = Array.from({ length: 1000 }, (_, k) =>
      h(Link, { href: `/p${k}` }, () => (renders.set(k, (renders.get(k) ?? 0) + 1), 'x'))
    )
    mount(() => links, { global: { plugins: [createRouter({ location })] } })
    renders.clear()
    location.navigate('/p500')
    await nextTick()
    expect([...renders.keys()].toSorted((a, b) => a - b)).toEqual([0, 500])
    renders.clear()
    location.navigate('/nowhere')
    await nextTick()
    expect([...renders.keys()]).toEqual([500])
  })

  it('same for prefix links: only sections entered or left re-render', async () => {
    const location = memory('/s0/x')
    const renders = new Map<number, number>()
    const links = Array.from({ length: 1000 }, (_, k) =>
      h(
        Link,
        { href: `/s${k}`, prefix: true },
        () => (renders.set(k, (renders.get(k) ?? 0) + 1), 'x')
      )
    )
    mount(() => links, { global: { plugins: [createRouter({ location })] } })
    renders.clear()
    location.navigate('/s0/y') // same section
    await nextTick()
    expect([...renders.keys()]).toEqual([])
    location.navigate('/s500/z')
    await nextTick()
    expect([...renders.keys()].toSorted((a, b) => a - b)).toEqual([0, 500])
  })

  it('unmounted components stop reacting', async () => {
    const location = memory('/a')
    let renders = 0
    const Comp = defineComponent({
      setup: () => {
        const p = useParams()
        return () => (renders++, h('i', p.value.x))
      },
    })
    const w = mount(() => h(Route, { path: '/:x' }, () => h(Comp)), {
      global: { plugins: [createRouter({ location })] },
    })
    location.navigate('/b')
    await nextTick()
    expect(renders).toBe(2)
    w.unmount()
    location.navigate('/c')
    await nextTick()
    expect(renders).toBe(2)
  })

  it('1000-route table: every route renders its own page', async () => {
    const routes = Array.from({ length: 1000 }, (_, i) => ({
      path: `/route${i}`,
      component: page(`P${i}`),
    }))
    const location = memory('/route0')
    const w = mount(View, { global: { plugins: [createRouter({ routes, location })] } })
    for (let i = 0; i < 1000; i += 37) {
      location.navigate(`/route${i}`)
      await nextTick()
      expect(w.text()).toBe(`P${i}`)
    }
  })
})
