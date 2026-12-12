import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import { createApp, defineComponent, h, nextTick, ref } from 'vue'
import {
  createRouter,
  type Router,
  useLocation,
  useMatch,
  useParams,
  useRouter,
  useSearch,
  useSearchParams,
} from 'wouter-vue'
import { hash } from 'wouter-vue/hash'
import { memory } from 'wouter-vue/memory'

/** Runs a composable inside a component mounted with the router; returns its result. */
function withRouter<T>(router: Router | undefined, fn: () => T): T {
  let out!: T
  mount(defineComponent({ setup: () => ((out = fn()), () => null) }), {
    global: { plugins: router ? [router] : [] },
  })
  return out
}

describe('createRouter', () => {
  it('matches the table once per navigation', () => {
    const loc = memory('/users/1')
    const r = createRouter({ location: loc, routes: [{ path: '/users/:id' }] })
    expect(r.match.value?.params).toEqual({ id: '1' })
    loc.navigate('/users/2')
    expect(r.match.value?.params).toEqual({ id: '2' })
    loc.navigate('/nope')
    expect(r.match.value).toBeNull()
  })

  it('defaults to the browser location', () => {
    history.replaceState(null, '', '/x')
    const r = createRouter()
    expect(r.path.value).toBe('/x')
    expect(r.match.value).toBeNull()
  })

  it('resolve() matches any path without navigating', () => {
    const r = createRouter({ location: memory('/'), routes: [{ path: '/a/:b' }] })
    expect(r.resolve('/a/1')?.params).toEqual({ b: '1' })
    expect(r.resolve('~/a/1')).toBeNull()
    expect(r.path.value).toBe('/')
  })

  describe('base', () => {
    it('strips base, case-insensitively, on a segment boundary', () => {
      const loc = memory('/app/users')
      const r = createRouter({ location: loc, base: '/app', routes: [{ path: '/users' }] })
      expect(r.path.value).toBe('/users')
      expect(r.match.value).not.toBeNull()
      loc.navigate('/APP')
      expect(r.path.value).toBe('/')
      loc.navigate('/apple')
      expect(r.path.value).toBe('~/apple')
      expect(r.match.value).toBeNull()
      loc.navigate('/other')
      expect(r.path.value).toBe('~/other')
    })

    it('prefixes navigate and href; ~ escapes the base', () => {
      const loc = memory('/app')
      const r = createRouter({ location: loc, base: '/app' })
      expect(r.href('/x')).toBe('/app/x')
      expect(r.href('~/x')).toBe('/x')
      r.navigate('/y', { replace: true })
      expect(loc.history).toEqual(['/app/y'])
      r.navigate('~/out')
      expect(loc.path.value).toBe('/out')
    })

    it('treats "/" as no base', () => {
      const r = createRouter({ location: memory('/a'), base: '/' })
      expect(r.base).toBe('')
      expect(r.path.value).toBe('/a')
    })
  })

  it('href goes through the location mapping (hash)', () => {
    const r = createRouter({ location: hash(), base: '/b' })
    expect(r.href('/x')).toBe('#/b/x')
  })

  describe('isActive', () => {
    it('tracks the current path, trailing slash ignored, shared flag per target', () => {
      const loc = memory('/a/')
      const r = createRouter({ location: loc })
      const a = r.isActive('/a')
      expect(a.value).toBe(true)
      expect(r.isActive('/a/')).toBe(a)
      const b = r.isActive('/b')
      expect(b.value).toBe(false)
      loc.navigate('/b')
      expect([a.value, b.value]).toEqual([false, true])
      loc.navigate('/c')
      expect([a.value, b.value]).toEqual([false, false])
      expect(r.isActive('/c').value).toBe(true)
      loc.navigate('/a')
      expect([a.value, r.isActive('/c').value]).toEqual([true, false])
    })

    it('prefix: active on the target and under it, by whole segments', () => {
      const loc = memory('/users/7/posts')
      const r = createRouter({ location: loc })
      const users = r.isActive('/users', true)
      const root = r.isActive('/', true)
      const user7 = r.isActive('/users/7/', true)
      const x = r.isActive('/users-x', true)
      expect([users.value, root.value, user7.value, x.value]).toEqual([true, true, true, false])
      expect(r.isActive('/users').value).toBe(false) // exact flag is separate
      loc.navigate('/users-x/1')
      expect([users.value, root.value, user7.value, x.value]).toEqual([false, true, false, true])
      loc.navigate('/users')
      expect([users.value, user7.value, x.value]).toEqual([true, false, false])
    })

    it('outside the base nothing is active, not even the root prefix', () => {
      const loc = memory('/other')
      const r = createRouter({ location: loc, base: '/app' })
      expect(r.isActive('/', true).value).toBe(false)
      loc.navigate('/app/x')
      expect(r.isActive('/', true).value).toBe(true)
    })

    it('is relative to base', () => {
      const loc = memory('/app/x')
      const r = createRouter({ location: loc, base: '/app' })
      expect(r.isActive('/x').value).toBe(true)
      loc.navigate('/x')
      expect(r.isActive('/x').value).toBe(false)
    })
  })

  it('stops following the location when the last app using it unmounts', () => {
    const loc = memory('/a')
    const r = createRouter({ location: loc })
    const a = r.isActive('/a')
    const one = createApp({ render: () => null }).use(r)
    const two = createApp({ render: () => null }).use(r)
    one.mount(document.createElement('div'))
    two.mount(document.createElement('div'))
    one.unmount()
    loc.navigate('/b')
    expect(a.value).toBe(false) // `two` still uses it
    two.unmount()
    loc.navigate('/a')
    expect(a.value).toBe(false) // released: no subscription on the location
    // a new app brings it back, resynced with the location
    const three = createApp({ render: () => null }).use(r)
    three.mount(document.createElement('div'))
    expect(a.value).toBe(true)
    loc.navigate('/b')
    expect(a.value).toBe(false)
    three.unmount()
  })

  it('install provides the router', () => {
    const r = createRouter({ location: memory('/') })
    expect(withRouter(r, () => useRouter())).toBe(r)
  })
})

describe('composables', () => {
  it('useRouter without install falls back to one shared browser router', () => {
    const a = withRouter(undefined, () => useRouter())
    const b = withRouter(undefined, () => useRouter())
    expect(a).toBe(b)
    expect(a.location).toBeDefined()
  })

  it('useLocation returns the router path and navigate', () => {
    const r = createRouter({ location: memory('/a') })
    const [path, navigate] = withRouter(r, () => useLocation())
    expect(path).toBe(r.path)
    navigate('/b')
    expect(path.value).toBe('/b')
  })

  it('useParams reads router match params outside of <Route>', () => {
    const loc = memory('/u/1')
    const r = createRouter({ location: loc, routes: [{ path: '/u/:id' }] })
    const params = withRouter(r, () => useParams())
    expect(params.value).toEqual({ id: '1' })
    loc.navigate('/zzz')
    expect(params.value).toEqual({})
  })

  it('useMatch with a static and a reactive pattern', async () => {
    const loc = memory('/a/1')
    const r = createRouter({ location: loc })
    const pattern = ref('/a/:x')
    const [fixed, reactive] = withRouter(r, () => [
      useMatch('/a/:x'),
      useMatch(() => pattern.value),
    ])
    expect(fixed.value).toEqual({ x: '1' })
    pattern.value = '/b/:x'
    expect(reactive.value).toBeNull()
    loc.navigate('/b/2')
    expect(reactive.value).toEqual({ x: '2' })
    expect(fixed.value).toBeNull()
  })

  it('useSearch is the location search ref', () => {
    const loc = memory('/?a=1')
    const r = createRouter({ location: loc })
    const search = withRouter(r, () => useSearch())
    expect(search.value).toBe('a=1')
    loc.navigate('/?b=2')
    expect(search.value).toBe('b=2')
  })

  describe('useSearchParams', () => {
    it('reads and writes', () => {
      const loc = memory('/list?page=1&tag=a&tag=b')
      const r = createRouter({ location: loc })
      const [params, set] = withRouter(r, () => useSearchParams())
      expect(params.value.get('page')).toBe('1')
      expect(params.value.getAll('tag')).toEqual(['a', 'b'])
      set({ page: '2', sort: 'asc' })
      expect(loc.history.at(-1)).toBe('/list?page=2&sort=asc')
      expect(params.value.get('sort')).toBe('asc')
    })

    it('functional update via a URLSearchParams copy, replace option, empty drops ?', () => {
      const loc = memory('/l?a=1')
      const r = createRouter({ location: loc })
      const [params, set] = withRouter(r, () => useSearchParams())
      const next = new URLSearchParams(params.value)
      next.append('b', '2')
      set(next, { replace: true })
      expect(loc.history).toEqual(['/l?a=1&b=2'])
      set({})
      expect(loc.history.at(-1)).toBe('/l')
    })

    it('keeps the router base', () => {
      const loc = memory('/app/l')
      const r = createRouter({ location: loc, base: '/app' })
      const [, set] = withRouter(r, () => useSearchParams())
      set({ q: 'x y' })
      expect(loc.history.at(-1)).toBe('/app/l?q=x+y')
    })
  })

  it('composables stay reactive inside a rendered component', async () => {
    const loc = memory('/a')
    const r = createRouter({ location: loc })
    const w = mount(
      defineComponent({
        setup() {
          const [path] = useLocation()
          return () => h('p', path.value)
        },
      }),
      { global: { plugins: [r] } }
    )
    loc.navigate('/b')
    await nextTick()
    expect(w.text()).toBe('/b')
  })
})
