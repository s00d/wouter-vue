// The live demo on the home page: a second, independent router in memory.
// Pages are tiny render functions; the point is the routing around them.
import { defineComponent, h } from 'vue'
import { Link, Redirect, type RouteRecord, useParams, useSearchParams, View } from 'wouter-vue'

const page = (title: string, ...body: unknown[]) =>
  h('div', { class: 'demo-page' }, [h('h3', title), ...(body as never[])])

// Components are objects: a bare function in `component` is a lazy loader.
const Home = {
  render: () =>
    page('Home', h('p', 'Click a link, or type a URL in the address bar and press Enter.')),
}

const Users = {
  render: () =>
    page(
      'Users',
      h(
        'ul',
        ['1', '2', '3'].map((id) =>
          h(
            'li',
            h(Link, { href: `/users/${id}`, activeClass: 'on' }, () => `User ${id}`)
          )
        )
      )
    ),
}

const User = defineComponent(() => {
  const params = useParams()
  const [query, setQuery] = useSearchParams()
  return () => {
    const tab = query.value.get('tab') ?? 'profile'
    return page(
      `User #${params.value.id}`,
      h(
        'p',
        { class: 'demo-tabs' },
        ['profile', 'posts'].map((t) =>
          h('button', { class: { on: tab === t }, onClick: () => setQuery({ tab: t }) }, t)
        )
      ),
      h('p', `Showing ${tab}. The tab lives in the query string.`)
    )
  }
})

const Settings = {
  render: () =>
    page(
      'Settings (a layout)',
      h('p', { class: 'demo-tabs' }, [
        h(Link, { href: '/settings', activeClass: 'on' }, () => 'Profile'),
        h(Link, { href: '/settings/keys/api', activeClass: 'on' }, () => 'Keys'),
      ]),
      h('div', { class: 'demo-nested' }, h(View))
    ),
}

const Profile = { render: () => h('p', 'A nested page: the index of settings.') }

const Keys = defineComponent(() => {
  const params = useParams()
  return () => h('p', `A nested page with an optional param: key = ${params.value.key ?? '(none)'}`)
})

const Slow = { render: () => page('Lazy page', h('p', 'Its loader took 800 ms.')) }

const Old = { render: () => h(Redirect, { to: '/users' }) }

const NotFound = defineComponent(() => {
  const params = useParams()
  return () =>
    page('404', h('p', `Nothing matches “/${params.value['*'] ?? ''}”: the catch-all caught it.`))
})

export const routes: RouteRecord[] = [
  { path: '/', component: Home },
  { path: '/users', component: Users },
  // only digits: /users/abc falls through to the catch-all
  { path: '/users/:id(\\d+)', component: User },
  {
    path: '/settings',
    component: Settings,
    children: [
      { path: '', component: Profile },
      { path: 'keys/:key?', component: Keys },
    ],
  },
  // a function is a loader: here a slow one, to show the pending state
  { path: '/lazy', component: () => new Promise((done) => setTimeout(done, 800, Slow)) },
  { path: '/old-users', component: Old },
  { path: '/*', component: NotFound },
]
