import { shallowRef } from 'vue'
import { decode, type Location, split } from './location.js'

let hashLocation: Location | undefined

/**
 * Hash location: `/#/users/1`. The query string is the real `location.search`;
 * `navigate('/a?x=1')` sets both, `navigate('/b')` clears it. Singleton.
 */
export const hash = (): Location => (hashLocation ||= createHash())

function createHash(): Location {
  const path = shallowRef('/')
  const search = shallowRef('')
  if (typeof history === 'undefined') return { path, search, navigate() {}, href: (to) => `#${to}` }

  const sync = () => {
    path.value = `/${decode(location.hash.replace(/^#?\/?/, ''))}`
    search.value = location.search.slice(1)
  }
  addEventListener('hashchange', sync)
  addEventListener('popstate', sync)
  sync()

  return {
    path,
    search,
    navigate(to, { replace, state = null } = {}) {
      const [p, q] = split(to.replace(/^#?\/?/, ''))
      history[replace ? 'replaceState' : 'pushState'](
        state,
        '',
        `${location.pathname}${q ? `?${q}` : ''}#/${p}`
      )
      sync()
    },
    href: (to) => `#${to}`,
  }
}
