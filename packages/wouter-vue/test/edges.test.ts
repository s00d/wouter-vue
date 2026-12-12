// Edge cases found by the audit: each test fails on the code before its fix.
import { flushPromises, mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import { createSSRApp, defineComponent, h, nextTick } from 'vue'
import { renderToString } from 'vue/server-renderer'
import { createRouter, Link, Route, type RouteRecord, useParams, View } from 'wouter-vue'
import { hash } from 'wouter-vue/hash'
import { memory } from 'wouter-vue/memory'
import { traverse } from './traverse'

const ShowParams = defineComponent(() => {
  const p = useParams()
  return () => h('b', JSON.stringify(p.value))
})

const app = (url: string, routes: RouteRecord[], render: () => unknown, base?: string) => {
  const location = memory(url)
  const router = createRouter({ location, routes, base })
  const w = mount(defineComponent({ setup: () => render as () => never }), {
    global: { plugins: [router] },
    attachTo: document.body,
  })
  return { w, router, location }
}

describe('decoding', () => {
  it('memory() decodes the path like browser(): SSR and client agree', async () => {
    const routes = [{ path: '/u/:id', component: ShowParams }]
    const router = createRouter({ location: memory('/u/caf%C3%A9'), routes })
    expect(await renderToString(createSSRApp(() => h(View)).use(router))).toBe(
      '<b>{&quot;id&quot;:&quot;café&quot;}</b>'
    )
    traverse('/u/caf%C3%A9')
    expect(createRouter({ routes }).match.value?.params).toEqual({ id: 'café' })
  })

  it('params decode reserved characters and % exactly once', () => {
    for (const [raw, id] of [
      ['what%3F', 'what?'],
      ['a%2Fb', 'a/b'],
      ['a%26b', 'a&b'],
      ['100%25', '100%'],
      ['%2541', '%41'],
    ]) {
      const loc = memory(`/u/${raw}`)
      expect(
        createRouter({ location: loc, routes: [{ path: '/u/:id' }] }).match.value?.params
      ).toEqual({ id })
    }
  })

  it('a static segment with non-ASCII characters matches its encoded URL', () => {
    const r = createRouter({ location: memory('/caf%C3%A9'), routes: [{ path: '/café' }] })
    expect(r.match.value?.chain[0].path).toBe('/café')
  })
})

describe('base', () => {
  it('a trailing slash in base is ignored', () => {
    const r = createRouter({
      location: memory('/app/u/1'),
      base: '/app/',
      routes: [{ path: '/u/:id' }],
    })
    expect(r.path.value).toBe('/u/1')
    expect(r.match.value?.params).toEqual({ id: '1' })
    expect(r.href('/u/2')).toBe('/app/u/2')
  })

  it('<Route> does not match outside the base', () => {
    const { w } = app('/other/page', [], () => h(Route, { path: '/*' }, () => 'NOTFOUND'), '/app')
    expect(w.text()).toBe('')
  })
})

describe('components', () => {
  it('a page under <View> reads the table params, not an enclosing <Route>', () => {
    const { w } = app('/u/7', [{ path: '/u/:id', component: ShowParams }], () =>
      h(Route, { path: '/u/*' }, () => h(View))
    )
    expect(w.text()).toBe('{"id":"7"}')
  })

  it('<Route component> accepts a loader', async () => {
    const { w } = app('/a', [], () =>
      h(Route, {
        path: '/a',
        component: () =>
          Promise.resolve({ __esModule: true, default: { render: () => h('i', 'lazy') } }),
      })
    )
    await flushPromises()
    await nextTick()
    expect(w.html()).toBe('<i>lazy</i>')
  })

  it('isActive ignores case, query and hash of the target', async () => {
    const { w, location } = app('/Users', [], () => [
      h(Link, { href: '/users?tab=a', activeClass: 'on', id: 'q' }),
      h(Link, { href: '/USERS#top', activeClass: 'on', id: 'h' }),
    ])
    expect(w.findAll('a.on').map((a) => a.attributes('id'))).toEqual(['q', 'h'])
    location.navigate('/other')
    await nextTick()
    expect(w.findAll('a.on')).toHaveLength(0)
  })

  it('external and download links are left to the browser', () => {
    const { w, location } = app(
      '/',
      [],
      () => [
        h(Link, { href: 'https://example.com/x', id: 'ext' }),
        h(Link, { href: '//cdn.example.com/x', id: 'proto' }),
        h(Link, { href: 'mailto:a@b.c', id: 'mail' }),
        h(Link, { href: '/file.pdf', download: '', id: 'dl' }),
      ],
      '/app'
    )
    const prevented: boolean[] = []
    addEventListener('click', (e) => (prevented.push(e.defaultPrevented), e.preventDefault()), {
      once: false,
    })
    for (const id of ['ext', 'proto', 'mail', 'dl']) w.find(`#${id}`).trigger('click')
    expect(prevented).toEqual([false, false, false, false])
    expect(location.history).toEqual(['/'])
    expect(w.find('#ext').attributes('href')).toBe('https://example.com/x')
    expect(w.find('#proto').attributes('href')).toBe('//cdn.example.com/x')
  })
})

describe('hash()', () => {
  it('navigating without a query clears it', () => {
    const loc = hash()
    loc.navigate('/users/7?tab=posts')
    expect(loc.search.value).toBe('tab=posts')
    loc.navigate('/')
    expect(loc.search.value).toBe('')
  })
})

describe('memory()', () => {
  it('drops the #fragment from the path', () => {
    const loc = memory('/a#s')
    expect(loc.path.value).toBe('/a')
    loc.navigate('/b?x=1#t')
    expect([loc.path.value, loc.search.value]).toEqual(['/b', 'x=1'])
  })
})
