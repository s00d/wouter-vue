import { type Ref, shallowRef } from 'vue'

export interface NavigateOptions {
  replace?: boolean
  state?: unknown
}

/**
 * Source of truth for the current URL. One instance per app (browser/hash are
 * singletons): components never subscribe to events themselves.
 */
export interface Location {
  /** Pathname, decoded except `%` and reserved characters (`%25`, `%2F`, `%3F`…). */
  readonly path: Readonly<Ref<string>>
  /** Raw query string without the leading `?`. */
  readonly search: Readonly<Ref<string>>
  navigate(to: string, options?: NavigateOptions): void
  /** Maps an app path to an `href` attribute (e.g. adds `#` for hash routing). */
  href?(to: string): string
}

/**
 * Decodes a pathname for display and matching, but keeps `%` itself encoded
 * (as well as reserved characters, which decodeURI leaves alone), so the
 * matcher can decode each param exactly once.
 */
export const decode = (s: string): string => {
  try {
    return decodeURI(s.replace(/%25/gi, '%2525'))
  } catch {
    return s
  }
}

/** Splits `/a?b=1` into a location with static refs; used on the server and by `memory`. */
export const split = (url: string): [string, string] => {
  const i = url.indexOf('?')
  return i < 0 ? [url, ''] : [url.slice(0, i), url.slice(i + 1)]
}

let browserLocation: Location | undefined

/**
 * History API location. Created on first use; patches `pushState`/`replaceState`
 * once so navigations made by any code are seen. Outside a browser it is a
 * static `/` location.
 */
export const browser = (): Location => (browserLocation ||= createBrowser())

function createBrowser(): Location {
  const path = shallowRef('/')
  const search = shallowRef('')
  if (typeof history === 'undefined') return { path, search, navigate() {} }

  const sync = () => {
    path.value = decode(location.pathname)
    search.value = location.search.slice(1)
  }
  for (const method of ['pushState', 'replaceState'] as const) {
    const original = history[method]
    history[method] = function (...args: Parameters<History['pushState']>) {
      original.apply(this, args)
      sync()
    }
  }
  addEventListener('popstate', sync)
  sync()

  return {
    path,
    search,
    navigate: (to, { replace, state = null } = {}) =>
      history[replace ? 'replaceState' : 'pushState'](state, '', to),
  }
}
