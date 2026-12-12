// Vue DevTools plugin: runs the real install path (router.install → lazy
// chunk → setupDevToolsPlugin) against a fake DevTools API that records calls.
import { flushPromises, mount } from '@vue/test-utils'
import { describe, expect, it, onTestFinished, vi } from 'vitest'
import { type Component, defineComponent, h, nextTick } from 'vue'
import { createRouter, Link, Redirect, Route, type RouteRecord, View } from 'wouter-vue'
import { memory } from 'wouter-vue/memory'

type Handler = (payload: Record<string, unknown>) => void
interface Fake {
  descriptor: Record<string, unknown>
  inspectors: { id: string; label: string }[]
  layers: { id: string; label: string }[]
  events: { layerId: string; event: Record<string, unknown> }[]
  sent: string[]
  on: Record<string, Handler>
  notified: number
}

const plugins: Fake[] = []
let registered: (() => void) | undefined
vi.mock('@vue/devtools-api', () => ({
  setupDevToolsPlugin(descriptor: Record<string, unknown>, fn: (api: unknown) => void) {
    const fake: Fake = {
      descriptor,
      inspectors: [],
      layers: [],
      events: [],
      sent: [],
      on: {},
      notified: 0,
    }
    let time = 0
    const api = {
      on: new Proxy(
        {},
        { get: (_, k: string) => (handler: Handler) => void (fake.on[k] = handler) }
      ),
      addInspector: (o: Fake['inspectors'][0]) => fake.inspectors.push(o),
      addTimelineLayer: (o: Fake['layers'][0]) => fake.layers.push(o),
      addTimelineEvent: (e: Fake['events'][0]) => fake.events.push(e),
      sendInspectorTree: (id: string) => fake.sent.push(`tree:${id}`),
      sendInspectorState: (id: string) => fake.sent.push(`state:${id}`),
      notifyComponentUpdate: () => fake.notified++,
      now: () => (time += 5),
    }
    // as devtools-kit does for a plugin registered after mount
    fn(api)
    fn(api)
    plugins.push(fake)
    registered?.()
  },
}))

const text = (t: string) => defineComponent({ name: t, render: () => h('i', t) })
const Layout = defineComponent({ name: 'Layout', render: () => h('section', h(View)) })

const start = async (url: string, routes: RouteRecord[]) => {
  const location = memory(url)
  const router = createRouter({ location, routes })
  const ready = new Promise<void>((done) => (registered = done))
  const w = mount(
    defineComponent({
      render: () => [
        h(View),
        h(Link, { href: '/users', prefix: true }, () => 'Users'),
        h(Link, { href: '/' }, () => 'Home'),
        h(Route, { path: '/users/:id' }),
      ],
    }),
    { global: { plugins: [router], config: { errorHandler: () => {} } } }
  )
  await ready
  const fake = plugins.at(-1)!
  const app = w.vm.$.appContext.app
  const call = <T extends Record<string, unknown>>(hook: string, payload: T) => {
    const p = { app, ...payload }
    fake.on[hook](p)
    return p
  }
  const inspector = fake.inspectors[0].id
  const tree = (filter = '') =>
    call('getInspectorTree', { inspectorId: inspector, filter, rootNodes: [] }).rootNodes as Node[]
  const state = (nodeId: string) =>
    call('getInspectorState', { inspectorId: inspector, nodeId, state: {} }).state as Record<
      string,
      { key: string; value: unknown }[]
    >
  const events = () =>
    fake.events.map(
      ({ event: e }) =>
        `${e.title} | ${e.subtitle}${e.logType === 'default' ? '' : ` | ${e.logType}`}`
    )
  return { w, router, location, fake, call, inspector, tree, state, events }
}

interface Node {
  id: string
  label: string
  tags: { label: string }[]
  children?: Node[]
}
const flat = (nodes: Node[]): Node[] => nodes.flatMap((n) => [n, ...flat(n.children ?? [])])
const tagsOf = (nodes: Node[], label: string) =>
  flat(nodes)
    .find((n) => n.label === label)
    ?.tags.map((t) => t.label)
const field = (s: Record<string, { key: string; value: unknown }[]>, group: string, key: string) =>
  s[group]?.find((f) => f.key === key)?.value

const routes = (
  loadUser: () => Promise<unknown> = () => Promise.resolve(text('User'))
): RouteRecord[] => [
  { path: '/', component: text('Home'), name: 'home' },
  { path: '/users', component: text('Users') },
  { path: '/users/:id(\\d+)', component: loadUser, title: 'A user' },
  {
    path: '/settings',
    component: Layout,
    children: [
      { path: '', component: text('Profile') },
      { path: 'keys/:key?', component: text('Keys') },
    ],
  },
  {
    path: '/old',
    component: defineComponent(() => () => h(Redirect, { to: '/users', replace: true })),
  },
  { path: '/broken', component: () => Promise.reject(new Error('chunk 404')) },
  { path: '/*', component: text('404') },
]

describe('devtools', () => {
  it('registers a plugin per app with an inspector and a timeline layer', async () => {
    const { fake } = await start('/', routes())
    expect(fake.descriptor).toMatchObject({ label: 'wouter-vue', packageName: 'wouter-vue' })
    expect(fake.inspectors.map((i) => i.label)).toEqual(['Routes'])
    expect(fake.layers.map((l) => l.label)).toEqual(['Navigations'])
    expect(fake.events).toHaveLength(1)
  })

  it('inspector tree: full paths, nesting and tags', async () => {
    const { tree } = await start('/settings/keys/api', routes())
    const nodes = tree()
    expect(nodes[0].label).toBe('Current location: /settings/keys/api')
    expect(flat(nodes).map((n) => n.label)).toEqual([
      'Current location: /settings/keys/api',
      '/',
      '/users',
      '/users/:id(\\d+)',
      '/settings',
      '/settings',
      '/settings/keys/:key?',
      '/old',
      '/broken',
      '/*',
    ])
    expect(nodes.find((n) => n.label === '/settings')!.children!.map((n) => n.label)).toEqual([
      '/settings',
      '/settings/keys/:key?',
    ])
    expect(tagsOf(nodes, '/settings')).toEqual(['active'])
    expect(tagsOf(nodes, '/settings/keys/:key?')).toEqual(['exact'])
    expect(tagsOf(nodes, '/')).toEqual(['home'])
    expect(tagsOf(nodes, '/users/:id(\\d+)')).toEqual(['lazy'])
    expect(tagsOf(nodes, '/*')).toEqual(['catch-all'])
  })

  it('filter: text keeps matching records, a URL marks what it matches', async () => {
    const { tree } = await start('/', routes())
    expect(flat(tree('keys').slice(1)).map((n) => n.label)).toEqual([
      '/settings',
      '/settings/keys/:key?',
    ])
    const byUrl = tree('/users/7')
    expect(tagsOf(byUrl, '/users/:id(\\d+)')).toEqual(['matches', 'lazy'])
    expect(tagsOf(tree('/nowhere'), '/*')).toEqual(['matches', 'catch-all'])
  })

  it('current location state and editing it navigates', async () => {
    const { state, call, inspector, location, router } = await start('/users/7?tab=posts', routes())
    const s = state('~current')
    expect(field(s, 'location', 'path')).toBe('/users/7')
    expect(field(s, 'location', 'search')).toBe('tab=posts')
    expect(field(s, 'match', 'params')).toEqual({ id: '7' })
    expect(s['active links'].slice(1)).toEqual([{ key: '/users', value: 'active (prefix)' }])
    call('editInspectorState', {
      inspectorId: inspector,
      nodeId: '~current',
      path: ['path'],
      state: { value: '/users/8' },
    })
    expect(location.history.at(-1)).toBe('/users/8?tab=posts')
    call('editInspectorState', {
      inspectorId: inspector,
      nodeId: '~current',
      path: ['search'],
      state: { value: '' },
    })
    expect(router.path.value).toBe('/users/8')
    expect(location.search.value).toBe('')
  })

  it('record state: pattern, params, component, layout, own data', async () => {
    const { state, tree } = await start('/', routes())
    const id = (label: string) => flat(tree()).find((n) => n.label === label)!.id
    const user = state(id('/users/:id(\\d+)'))
    expect(field(user, 'record', 'params')).toEqual(['id'])
    expect(field(user, 'record', 'component')).toBe('() => import(…)')
    expect(user.data).toEqual([{ key: 'title', value: 'A user' }])
    const keys = state(id('/settings/keys/:key?'))
    expect(field(keys, 'record', 'params')).toEqual(['key?'])
    expect(field(keys, 'record', 'layout')).toBe('/settings')
    expect(field(keys, 'record', 'component')).toBe('Keys')
    expect(field(state(id('/*')), 'record', 'params')).toEqual(['*'])
  })

  it('timeline: kind of each navigation, catch-all and no match', async () => {
    const { router, events, fake } = await start('/', routes())
    router.navigate('/users')
    await nextTick()
    router.navigate('/users?page=2', { replace: true })
    await nextTick()
    router.navigate('/old')
    await flushPromises()
    router.navigate('/missing')
    await nextTick()
    expect(events()).toEqual([
      '/ | initial',
      '/users | push',
      '/users?page=2 | replace',
      '/old | push',
      '/users | redirect',
      '/missing | push · catch-all | warning',
    ])
    const push = fake.events[1].event
    expect(push.data).toMatchObject({ kind: 'push', from: '/', to: '/users', matched: ['/users'] })
    expect(fake.notified).toBe(5)
  })

  it('no match: a tag on the current location and a warning', async () => {
    const { router, events, tree } = await start('/', [{ path: '/', component: text('Home') }])
    router.navigate('/missing')
    await nextTick()
    expect(events().at(-1)).toBe('/missing | push · no match | warning')
    expect(tree()[0].tags.map((t) => t.label)).toEqual(['no match'])
  })

  it('timeline: lazy pages report when they load or fail, once', async () => {
    // a fresh loader: async components are cached per loader
    const loadUser = vi.fn<() => Promise<Component>>(() => Promise.resolve(text('User')))
    const { router, events } = await start('/', routes(loadUser))
    router.navigate('/users/7')
    await flushPromises()
    router.navigate('/users/8')
    await flushPromises()
    router.navigate('/broken')
    await flushPromises()
    expect(events()).toEqual([
      '/ | initial',
      '/users/7 | push',
      'Loaded /users/:id(\\d+) | 5 ms',
      '/users/8 | push',
      '/broken | push',
      'Failed to load /broken | 5 ms | error',
    ])
    // the page's own load is shared, not repeated
    expect(loadUser).toHaveBeenCalledTimes(1)
  })

  it('a change made outside the router is a history navigation', async () => {
    const { location, events, router } = await start('/', routes())
    router.navigate('/users')
    await nextTick()
    // what Back/Forward look like: the location changes without router.navigate
    location.reset()
    await nextTick()
    expect(events()).toEqual(['/ | initial', '/users | push', '/ | history'])
  })

  it('component tree: View, Link and Route tags and routing state', async () => {
    const { w, call, router } = await start('/users/7', routes())
    await flushPromises()
    const tags = (c: { $: unknown }) =>
      (
        call('visitComponentTree', { componentInstance: c.$, treeNode: { tags: [] } }).treeNode as {
          tags: { label: string; backgroundColor: number }[]
        }
      ).tags.map((t) => t.label)
    const view = w.findComponent(View).vm
    const [users, home] = w.findAllComponents(Link).map((l) => l.vm)
    const route = w.findComponent(Route).vm
    expect(tags(view)).toEqual(['/users/:id(\\d+)'])
    expect(tags(users)).toEqual(['/users'])
    expect(tags(home)).toEqual(['/'])
    expect(tags(route)).toEqual(['/users/:id'])
    const routing = (c: { $: unknown }) =>
      Object.fromEntries(
        (
          call('inspectComponent', { componentInstance: c.$, instanceData: { state: [] } })
            .instanceData as { state: { type: string; key: string; value: unknown }[] }
        ).state
          .filter((s) => s.type === 'Routing')
          .map((s) => [s.key, s.value])
      )
    expect(routing(users)).toMatchObject({ target: '/users', active: true, exact: false })
    expect(routing(view)).toMatchObject({ depth: 0, record: '/users/:id(\\d+)' })
    expect(routing(route)).toMatchObject({ pattern: '/users/:id', params: { id: '7' } })
    router.navigate('/nope')
    await nextTick()
    expect(tags(route)).toEqual(['/users/:id'])
    expect(routing(route).params).toBeNull()
  })

  it('production with __VUE_PROD_DEVTOOLS__: loads only when the extension is there', async () => {
    vi.stubEnv('NODE_ENV', 'production')
    vi.stubGlobal('__VUE_PROD_DEVTOOLS__', true)
    onTestFinished(() => {
      vi.unstubAllEnvs()
      vi.unstubAllGlobals()
    })
    const before = plugins.length
    // no extension hook: nothing loads
    const quiet = mount(View, { global: { plugins: [createRouter({ location: memory('/') })] } })
    // with the hook (as the browser extension sets it): the plugin registers.
    // Imports settle in order, so a load started by the first app would land first.
    vi.stubGlobal('__VUE_DEVTOOLS_GLOBAL_HOOK__', {})
    await start('/', routes())
    expect(plugins.length - before).toBe(1)
    quiet.unmount()
  })

  it('stops following navigations when the app unmounts', async () => {
    const { w, router, events } = await start('/', routes())
    w.unmount()
    router.navigate('/users')
    await nextTick()
    expect(events()).toEqual(['/ | initial'])
  })
})
