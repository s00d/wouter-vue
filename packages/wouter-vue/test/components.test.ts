import { flushPromises, mount } from '@vue/test-utils'
import { describe, expect, it, onTestFinished, vi } from 'vitest'
import {
  type Component,
  defineComponent,
  h,
  nextTick,
  onMounted,
  onUnmounted,
  Transition,
} from 'vue'
import { createRouter, Link, Redirect, Route, type RouteRecord, useParams, View } from 'wouter-vue'
import { memory } from 'wouter-vue/memory'

const setup = (url: string, routes: RouteRecord[] = [], base?: string) => {
  const location = memory(url)
  const router = createRouter({ location, routes, base })
  const render = (c: Component | (() => unknown)) =>
    mount(typeof c === 'function' ? defineComponent({ setup: () => c as () => never }) : c, {
      global: { plugins: [router] },
      attachTo: document.body,
    })
  return { location, router, render }
}

const text = (t: string) => defineComponent({ render: () => h('i', t) })

describe('<View>', () => {
  it('renders the matched component and nothing when unmatched', async () => {
    const { location, render } = setup('/a', [{ path: '/a', component: text('A') }])
    const w = render(() => h(View))
    expect(w.html()).toBe('<i>A</i>')
    location.navigate('/none')
    await nextTick()
    expect(w.html()).toBe('')
  })

  it('nested views render each level of the chain', async () => {
    const Layout = defineComponent({ render: () => h('section', [h('h1', 'L'), h(View)]) })
    const routes = [
      {
        path: '/u',
        component: Layout,
        children: [
          { path: '', component: text('index') },
          { path: ':id', component: text('one') },
        ],
      },
    ]
    const { location, render } = setup('/u', routes)
    const w = render(() => h(View))
    expect(w.html()).toBe('<section>\n  <h1>L</h1><i>index</i>\n</section>')
    location.navigate('/u/7')
    await nextTick()
    expect(w.find('i').text()).toBe('one')
  })

  it('does not re-render or remount when only params change', async () => {
    let mounts = 0
    let renders = 0
    const User = defineComponent({
      setup() {
        const params = useParams()
        onMounted(() => mounts++)
        return () => (renders++, h('b', params.value.id))
      },
    })
    const { location, render } = setup('/u/1', [{ path: '/u/:id', component: User }])
    const w = render(() => h(View))
    location.navigate('/u/2')
    await nextTick()
    expect(w.text()).toBe('2')
    expect(mounts).toBe(1)
    expect(renders).toBe(2) // only User re-rendered for the new param
  })

  it('loads lazy components once and caches the async wrapper', async () => {
    const loader = vi.fn<() => Promise<unknown>>(() =>
      Promise.resolve({ __esModule: true, default: text('lazy') })
    )
    const { location, render } = setup('/l', [
      { path: '/l', component: loader },
      { path: '/o', component: text('o') },
    ])
    const w = render(() => h(View))
    await flushPromises()
    await nextTick()
    expect(w.text()).toBe('lazy')
    location.navigate('/o')
    await nextTick()
    location.navigate('/l')
    await nextTick()
    expect(w.text()).toBe('lazy')
    expect(loader).toHaveBeenCalledTimes(1)
  })

  it('slot receives Component and route record (wrap with Transition)', async () => {
    const rec = { path: '/a', component: text('A'), title: 'Page A' }
    const { render } = setup('/a', [rec])
    const w = render(() =>
      h(View, null, {
        default: ({ Component, route }: { Component: unknown; route?: RouteRecord }) =>
          h('div', { title: route?.title as string }, [h(Transition, null, () => Component)]),
      })
    )
    expect(w.html()).toContain('title="Page A"')
    expect(w.text()).toBe('A')
  })
})

describe('<Route>', () => {
  it('renders slot with params when the path matches', async () => {
    const { location, render } = setup('/p/5')
    const w = render(() =>
      h(
        Route,
        { path: '/p/:id' },
        { default: ({ params }: { params: { id: string } }) => `id ${params.id}` }
      )
    )
    expect(w.text()).toBe('id 5')
    location.navigate('/q')
    await nextTick()
    expect(w.text()).toBe('')
  })

  it('renders the component prop and provides params to useParams', () => {
    const Child = defineComponent({
      setup: () => {
        const p = useParams()
        return () => h('b', p.value.x)
      },
    })
    const { render } = setup('/r/abc')
    const w = render(() => h(Route, { path: '/r/:x', component: Child }))
    expect(w.text()).toBe('abc')
  })

  it('reacts to a changing path prop', async () => {
    const Host = defineComponent({
      props: ['p'],
      render() {
        return h(Route, { path: this.p }, () => 'hit')
      },
    })
    const w = mount(Host, { props: { p: '/a' }, global: { plugins: [setup('/b').router] } })
    expect(w.text()).toBe('')
    await w.setProps({ p: '/b' })
    expect(w.text()).toBe('hit')
  })

  it('renders nothing for a matched route without slot or component', () => {
    const { render } = setup('/a')
    expect(render(() => h(Route, { path: '/a' })).html()).toBe('')
  })
})

describe('<Link>', () => {
  it('renders href, content and attrs', () => {
    const { render } = setup('/', [], '/app')
    const w = render(() => h(Link, { to: '/about', class: 'c', 'data-x': '1' }, () => 'About'))
    const a = w.find('a')
    expect(a.attributes()).toMatchObject({ href: '/app/about', class: 'c', 'data-x': '1' })
    expect(a.text()).toBe('About')
  })

  it('href wins over to; ~ escapes base', () => {
    const { render } = setup('/', [], '/app')
    expect(
      render(() => h(Link, { href: '/h', to: '/t' }))
        .find('a')
        .attributes('href')
    ).toBe('/app/h')
    expect(
      render(() => h(Link, { href: '~/out' }))
        .find('a')
        .attributes('href')
    ).toBe('/out')
  })

  it('click navigates (push by default, replace and state on demand)', async () => {
    const { location, render } = setup('/')
    const w = render(() => [
      h(Link, { href: '/a', id: 'a' }),
      h(Link, { href: '/b', id: 'b', replace: true, state: 1 }),
    ])
    await w.find('#a').trigger('click')
    expect(location.history).toEqual(['/', '/a'])
    await w.find('#b').trigger('click')
    expect(location.history).toEqual(['/', '/b'])
  })

  it.each([['ctrlKey'], ['metaKey'], ['altKey'], ['shiftKey']])(
    'ignores %s clicks',
    async (key) => {
      const { location, render } = setup('/')
      const w = render(() => h(Link, { href: '/a' }))
      await w.find('a').trigger('click', { [key]: true })
      expect(location.history).toEqual(['/'])
    }
  )

  it('ignores non-primary button and target=_blank, follows target=_self', async () => {
    const { location, render } = setup('/')
    // stop happy-dom from following the native link after <Link> lets it through
    const stop = (e: Event) => e.preventDefault()
    addEventListener('click', stop)
    onTestFinished(() => removeEventListener('click', stop))
    const w = render(() => [
      h(Link, { href: '/x', id: 'blank', target: '_blank' }),
      h(Link, { href: '/y', id: 'self', target: '_self' }),
    ])
    await w.find('#blank').trigger('click', { button: 1 })
    await w.find('#blank').trigger('click')
    expect(location.history).toEqual(['/'])
    await w.find('#self').trigger('click')
    expect(location.history).toEqual(['/', '/y'])
  })

  it('emits click before navigating; preventDefault cancels', async () => {
    const { location, render } = setup('/')
    const order: string[] = []
    const w = render(() => [
      h(Link, { href: '/a', id: 'a', onClick: () => order.push(`click@${location.path.value}`) }),
      h(Link, { href: '/b', id: 'b', onClick: (e: MouseEvent) => e.preventDefault() }),
    ])
    await w.find('#a').trigger('click')
    expect(order).toEqual(['click@/'])
    expect(location.path.value).toBe('/a')
    await w.find('#b').trigger('click')
    expect(location.path.value).toBe('/a')
  })

  it('active state: class, aria-current, slot prop; trailing slash ignored', async () => {
    const { location, render } = setup('/a/')
    const w = render(() =>
      h(
        Link,
        { href: '/a', activeClass: 'on', class: 'base' },
        { default: ({ active }: { active: boolean }) => (active ? 'yes' : 'no') }
      )
    )
    const a = w.find('a')
    expect(a.classes()).toEqual(['base', 'on'])
    expect(a.attributes('aria-current')).toBe('page')
    expect(a.text()).toBe('yes')
    location.navigate('/b')
    await nextTick()
    expect(a.classes()).toEqual(['base'])
    expect(a.attributes('aria-current')).toBeUndefined()
    expect(a.text()).toBe('no')
  })

  it('prefix: active under the target, aria-current="true" for an ancestor', async () => {
    const { location, render } = setup('/users')
    const w = render(() => h(Link, { href: '/users', prefix: true, activeClass: 'on' }, () => 'u'))
    const a = w.find('a')
    expect(a.attributes('aria-current')).toBe('page')
    location.navigate('/users/7')
    await nextTick()
    expect(a.classes()).toEqual(['on'])
    expect(a.attributes('aria-current')).toBe('true')
    location.navigate('/about')
    await nextTick()
    expect(a.classes()).toEqual([])
    expect(a.attributes('aria-current')).toBeUndefined()
  })

  it('re-renders only when its active state changes', async () => {
    const { location, render } = setup('/x')
    let renders = 0
    render(() => h(Link, { href: '/a' }, () => (renders++, 'a')))
    const before = renders
    location.navigate('/y')
    await nextTick()
    location.navigate('/z')
    await nextTick()
    expect(renders).toBe(before)
    location.navigate('/a')
    await nextTick()
    expect(renders).toBe(before + 1)
  })

  describe('asChild', () => {
    it('puts href and click on the child, merging class and handlers', async () => {
      const { location, render } = setup('/')
      const own = vi.fn<(e: MouseEvent) => void>()
      const w = render(() =>
        h(Link, { href: '/c', asChild: true, activeClass: 'on', class: 'link' }, () =>
          h('button', { class: 'btn', onClick: own }, 'go')
        )
      )
      const b = w.find('button')
      expect(b.attributes('href')).toBe('/c')
      expect(b.classes()).toEqual(['btn', 'link'])
      await b.trigger('click')
      expect(own).toHaveBeenCalledOnce()
      expect(location.path.value).toBe('/c')
      expect(b.classes()).toContain('on')
    })

    it('renders nothing without a vnode child', () => {
      const { render } = setup('/')
      expect(render(() => h(Link, { href: '/c', asChild: true })).html()).toBe('')
    })
  })
})

describe('<Redirect>', () => {
  it('navigates on mount, replace and state supported', async () => {
    const { location, render } = setup('/old')
    render(() => h(Redirect, { to: '/new', replace: true }))
    expect(location.history).toEqual(['/new'])
  })

  it('pushes by default and renders nothing', () => {
    const { location, render } = setup('/old', [], '/b')
    const w = render(() => h(Redirect, { to: '/new' }))
    expect(location.history).toEqual(['/old', '/b/new'])
    expect(w.html()).toBe('')
  })

  it('unmounts cleanly together with the redirected-from tree', async () => {
    let unmounted = 0
    const Old = defineComponent({
      setup: () => (onUnmounted(() => unmounted++), () => h(Redirect, { to: '/b' })),
    })
    const { location, render } = setup('/a', [
      { path: '/a', component: Old },
      { path: '/b', component: text('B') },
    ])
    const w = render(() => h(View))
    await nextTick()
    expect(location.path.value).toBe('/b')
    expect(w.text()).toBe('B')
    expect(unmounted).toBe(1)
  })
})
