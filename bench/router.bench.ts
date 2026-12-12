/**
 * wouter-vue 2 vs vue-router vs wouter-vue 1 on the same app:
 * 1000 routes (every 10th with a param) and a catch-all, 100 links on screen,
 * a page that renders its params. Each router uses its own idiomatic API.
 *
 * Before anything is timed, every scenario checks that all routers render the
 * same page and the same active links for a set of URLs, so a fast but wrong
 * router cannot win.
 */
import { mount, type VueWrapper } from '@vue/test-utils'
import { expect, test } from 'vitest'
import { type Component, createSSRApp, defineComponent, h, nextTick } from 'vue'
import { renderToString } from 'vue/server-renderer'
import {
  createMemoryHistory,
  createRouter as createVueRouter,
  RouterLink,
  RouterView,
  type Router as VueRouter,
  useRoute,
} from 'vue-router'
import { createRouter, Link, type Router, useParams, View } from 'wouter-vue'
import { memory } from 'wouter-vue/memory'
import * as v1 from 'wouter-vue-v1'
import { memoryLocation } from 'wouter-vue-v1/memory-location'

const N = 1000
const LINKS = 100

const patterns = Array.from({ length: N }, (_, i) =>
  i % 10 === 0 ? `/s${i % 50}/:id/p${i}` : `/s${i % 50}/p${i}`
)
const urlOf = (i: number) => patterns[i].replace(':id', String(i))
const linked = Array.from({ length: LINKS }, (_, k) => urlOf(k * 10)) // param routes, on screen
const unlinked = Array.from({ length: 100 }, (_, k) => urlOf(k * 10 + 3)) // static routes, off screen
const misses = ['/nope', '/s1/p2/extra', '/s3/x/y/z']
// deterministic mix for resolve: hits of both kinds, deep params, misses
const probes = [...unlinked.slice(0, 40), ...linked.slice(0, 40), ...misses]

/** What the page shows: the matched params, identical across routers. */
const show = (params: Record<string, unknown>) => h('h1', JSON.stringify(params))
const NotFound = { render: () => h('h1', '404') }

// ---------- the three apps ----------

interface App {
  wrapper: VueWrapper
  go(url: string): Promise<void>
}

const V2Page = defineComponent(() => {
  const params = useParams()
  return () => show(params.value)
})
const v2Tree = (router: Router) =>
  mount(() => [linked.map((to) => h(Link, { href: to, activeClass: 'on' }, () => to)), h(View)], {
    global: { plugins: [router] },
  })

function v2App(url: string): App & { router: Router } {
  const location = memory(url)
  const router = createRouter({
    location,
    routes: [
      ...patterns.map((path) => ({ path, component: V2Page })),
      { path: '/*', component: NotFound },
    ],
  })
  const wrapper = v2Tree(router)
  return {
    wrapper,
    router,
    go: async (to) => {
      router.navigate(to)
      await nextTick()
    },
  }
}

const VrPage = defineComponent(() => {
  const route = useRoute()
  return () => show(route.params)
})
const vrTree = (router: VueRouter) =>
  mount(
    () => [
      linked.map((to) => h(RouterLink, { to, activeClass: '', exactActiveClass: 'on' }, () => to)),
      h(RouterView),
    ],
    { global: { plugins: [router] } }
  )

async function vueRouterApp(url: string): Promise<App & { router: VueRouter }> {
  const router = createVueRouter({
    history: createMemoryHistory(),
    routes: [
      ...patterns.map((path) => ({ path, component: VrPage })),
      { path: '/:all(.*)*', component: NotFound },
    ],
  })
  await router.push(url)
  const wrapper = vrTree(router)
  return {
    wrapper,
    router,
    go: async (to) => {
      await router.push(to)
      await nextTick()
    },
  }
}

const V1Page = defineComponent(() => {
  const params = v1.useParams()
  return () => show(params.value)
})

/** v1 has no router object: the table is the `<Switch>` children, rebuilt on mount. */
function v1App(url: string): App {
  const location = memoryLocation({ path: url })
  const wrapper = mount(() =>
    h(v1.Router, { hook: location.hook, searchHook: location.searchHook }, () => [
      linked.map((to) =>
        // v1 exposes the active state only through its slot
        h(
          v1.Link as Component,
          { href: to },
          {
            default: ({ isActive }: { isActive: boolean }) =>
              isActive ? h('span', { class: 'on' }, to) : to,
          }
        )
      ),
      h(v1.Switch, null, () => [
        ...patterns.map((path) => h(v1.Route, { path, component: V1Page })),
        h(v1.Route, { component: NotFound }),
      ]),
    ])
  )
  return {
    wrapper,
    go: async (to) => {
      location.navigate(to)
      await nextTick()
    },
  }
}

// ---------- correctness, checked before timing ----------

const page = (a: App) => a.wrapper.find('h1').text()
const active = (a: App) => a.wrapper.findAll('.on').map((x) => x.text())

/** Every router must show the same page (and v2/vue-router the same active link). */
async function sameResults(apps: Record<string, App>, urls: string[]) {
  for (const url of urls) {
    for (const a of Object.values(apps)) await a.go(url)
    const [first, ...rest] = Object.entries(apps)
    for (const [name, a] of rest)
      expect({ url, name, page: page(a) }).toEqual({ url, name, page: page(first[1]) })
    expect({ url, active: active(apps.v2) }).toEqual({
      url,
      active: linked.includes(url) ? [url] : [],
    })
    expect({ url, active: active(apps['vue-router']) }).toEqual({ url, active: active(apps.v2) })
    expect({ url, active: active(apps.v1) }).toEqual({ url, active: active(apps.v2) })
  }
}

const sample = [linked[3], unlinked[7], misses[0], linked[42], unlinked[99], misses[1]]
const cycle = (list: string[]) => {
  let i = 0
  return () => list[(i = (i + 7) % list.length)]
}

// ---------- scenarios ----------

test('create a router with 1000 routes', async ({ bench }) => {
  const records = [...patterns, '/*'].map((path) => ({ path, component: {} }))
  const vrRecords = [
    ...patterns.map((path) => ({ path, component: {} })),
    { path: '/:all(.*)*', component: {} },
  ]
  await bench.compare(
    bench('wouter-vue 2', () => {
      createRouter({ location: memory('/'), routes: records })
    }),
    bench('vue-router', () => {
      createVueRouter({ history: createMemoryHistory(), routes: vrRecords })
    })
  )
})

test('resolve 83 URLs (hits with and without params, misses)', async ({ bench }) => {
  const a2 = v2App('/')
  const vr = await vueRouterApp('/')
  // same answers: matched pattern and params
  for (const u of probes) {
    const m2 = a2.router.resolve(u)
    const mv = vr.router.resolve(u)
    const leaf = m2?.chain.at(-1)?.path
    // the catch-all is spelled differently and names its param differently
    const same = leaf === '/*' ? { path: '/:all(.*)*' } : { path: leaf, params: m2?.params }
    const other =
      leaf === '/*'
        ? { path: mv.matched.at(-1)?.path }
        : { path: mv.matched.at(-1)?.path, params: mv.params }
    expect({ url: u, ...other }).toEqual({ url: u, ...same })
  }
  const parser = v1.defaultRouter.parser
  const v1Patterns = [...patterns, '*']
  await bench.compare(
    bench('wouter-vue 2', () => {
      for (const u of probes) a2.router.resolve(u)
    }),
    bench('vue-router', () => {
      for (const u of probes) vr.router.resolve(u)
    }),
    bench('wouter-vue 1 (Switch scan)', () => {
      for (const u of probes) for (const p of v1Patterns) if (v1.matchRoute(parser, p, u)[0]) break
    })
  )
})

test('navigate to another page (links unchanged)', async ({ bench }) => {
  const apps = { v2: v2App('/'), 'vue-router': await vueRouterApp('/'), v1: v1App('/') }
  await sameResults(apps, sample)
  const next = { v2: cycle(unlinked), vr: cycle(unlinked), v1: cycle(unlinked) }
  await bench.compare(
    bench('wouter-vue 2', () => apps.v2.go(next.v2())),
    bench('vue-router', () => apps['vue-router'].go(next.vr())),
    bench('wouter-vue 1', () => apps.v1.go(next.v1()))
  )
})

test('navigate between linked pages (active link moves)', async ({ bench }) => {
  const apps = { v2: v2App('/'), 'vue-router': await vueRouterApp('/'), v1: v1App('/') }
  await sameResults(apps, sample)
  const next = { v2: cycle(linked), vr: cycle(linked), v1: cycle(linked) }
  await bench.compare(
    bench('wouter-vue 2', () => apps.v2.go(next.v2())),
    bench('vue-router', () => apps['vue-router'].go(next.vr())),
    bench('wouter-vue 1', () => apps.v1.go(next.v1()))
  )
})

test('mount the app (100 links + page) and unmount', async ({ bench }) => {
  // routers exist already, as in an app: only the component tree is timed.
  // The first apps stay mounted: vue-router resets its current route when its
  // last app unmounts, and would then mount an empty page.
  const a2 = v2App(linked[5])
  const vr = await vueRouterApp(linked[5])
  const once = [v2Tree(a2.router), vrTree(vr.router), v1App(linked[5]).wrapper]
  const [p2, pv, p1] = once.map((w) => w.find('h1').text())
  expect({ pv, p1 }).toEqual({ pv: p2, p1: p2 })
  const on = once.map((w) => w.findAll('.on').map((a) => a.text()))
  expect(on).toEqual([on[0], on[0], on[0]])
  expect(on[0]).toEqual([linked[5]])
  for (const w of once) w.unmount()
  await bench.compare(
    bench('wouter-vue 2', () => {
      v2Tree(a2.router).unmount()
    }),
    bench('vue-router', () => {
      vrTree(vr.router).unmount()
    }),
    bench('wouter-vue 1', () => {
      v1App(linked[5]).wrapper.unmount()
    })
  )
})

test('server-render one request (router + app + renderToString)', async ({ bench }) => {
  const url = linked[42]
  const v2Routes = [
    ...patterns.map((path) => ({ path, component: V2Page })),
    { path: '/*', component: NotFound },
  ]
  const vrRoutes = [
    ...patterns.map((path) => ({ path, component: VrPage })),
    { path: '/:all(.*)*', component: NotFound },
  ]
  const tree = (link: Component, prop: string, view: Component) => () => [
    linked.map((to) => h(link, { [prop]: to }, () => to)),
    h(view),
  ]
  const v2 = async () => {
    const router = createRouter({ location: memory(url), routes: v2Routes })
    return renderToString(createSSRApp(tree(Link, 'href', View)).use(router))
  }
  const vr = async () => {
    const router = createVueRouter({ history: createMemoryHistory(), routes: vrRoutes })
    await router.push(url)
    return renderToString(createSSRApp(tree(RouterLink, 'to', RouterView)).use(router))
  }
  // same page content: the params of the matched route
  const heading = (html: string) => html.match(/<h1>(.*?)<\/h1>/)?.[1]
  expect(heading(await v2())).toBe(heading(await vr()))
  await bench.compare(bench('wouter-vue 2', v2), bench('vue-router', vr))
})
