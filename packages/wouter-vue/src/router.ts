import {
  type App,
  type ComputedRef,
  computed,
  effectScope,
  type InjectionKey,
  inject,
  type Ref,
  type ShallowRef,
  shallowRef,
  watch,
} from 'vue'
import { browser, decode, type Location, type NavigateOptions } from './location.js'
import {
  createMatcher,
  type Match,
  matchPattern,
  type Params,
  type RouteRecord,
} from './matcher.js'

export interface RouterOptions<R extends RouteRecord = RouteRecord> {
  routes?: readonly R[]
  /** Defaults to the History API location. */
  location?: Location
  /** App mount path, e.g. `/app`. Paths outside it never match. */
  base?: string
}

export interface Router<R extends RouteRecord = RouteRecord> {
  readonly location: Location
  readonly base: string
  /** Current path relative to `base`; `~/x` when outside of it. */
  readonly path: ComputedRef<string>
  /** Result of matching `path` against the route table, computed once per navigation. */
  readonly match: ComputedRef<Match<R> | null>
  /** `~/x` skips the base. */
  navigate(to: string, options?: NavigateOptions): void
  /** Value for an `href` attribute. */
  href(to: string): string
  resolve(path: string): Match<R> | null
  /**
   * `true` while the current path equals `to` (trailing slash ignored), or with
   * `prefix` also lies under it (`/users` for `/users/7`, not `/users-x`). A
   * navigation flips only the flags whose value changes (at most two exact
   * ones, one per path segment for prefixes), so its cost does not grow with
   * the number of readers (links in menus, tabs…).
   */
  isActive(to: string, prefix?: boolean): Readonly<Ref<boolean>>
  /** Set by `<Redirect>` during server rendering. */
  redirectTo?: string
  install(app: App): void
}

const ROUTER: InjectionKey<Router> = Symbol('wouter-vue router')

declare const __VUE_PROD_DEVTOOLS__: boolean

const trim = (p: string) => (p.length > 1 && p.endsWith('/') ? p.slice(0, -1) : p)

const strip = (base: string, path: string): string => {
  if (!base) return path
  const n = base.length
  return path.slice(0, n).toLowerCase() === base.toLowerCase() &&
    (path.length === n || path[n] === '/')
    ? path.slice(n) || '/'
    : `~${path}`
}

/** Key of a link target: no query or hash, no trailing slash, lower case (matching ignores case). */
const keyOf = (to: string) => decode(trim(to.split(/[?#]/)[0])).toLowerCase()

// `/a/b` → `/a/b`, `*/`, `*/a`, `*/a/b`; outside the base the path only
const keysOf = (p: string) => {
  const k = [p]
  if (p[0] === '~') return k
  k.push('*/')
  for (let i = 0; (i = p.indexOf('/', i + 1)) > 0;) k.push(`*${p.slice(0, i)}`)
  if (p !== '/') k.push(`*${p}`)
  return k
}

export function createRouter<R extends RouteRecord>({
  routes = [],
  location = browser(),
  base = '',
}: RouterOptions<R> = {}): Router<R> {
  base = base.replace(/\/+$/, '')
  const matcher = createMatcher(routes)
  const abs = (to: string) => (to[0] === '~' ? to.slice(1) : base + (to[0] === '/' ? to : `/${to}`))
  const path = computed(() => strip(base, location.path.value))
  const resolve = (p: string) => (p[0] === '~' ? null : matcher.match(p))
  // A sync watcher keeps the keys of the current path — the path itself and,
  // as `*`-prefixed keys, every ancestor — and flips only flags whose value
  // changes; flags are created without reading reactive state, so a reader
  // depends on its own flag only.
  // ponytail: one flag per distinct link target, kept for the router's life
  const flags = new Map<string, ShallowRef<boolean>>()
  let lit: ShallowRef<boolean>[] = []
  let keys: string[] = []
  // The watcher is the only subscription that outlives readers (computeds
  // unsubscribe when unread). It stops when the last app using the router
  // unmounts — else a shared location (browser()) keeps router and matcher
  // alive — and starts again, resynced, when an app installs the router anew.
  // A detached scope keeps it independent of a component that creates the router.
  const follow = () => {
    const scope = effectScope(true)
    scope.run(() =>
      watch(
        path,
        (p) => {
          keys = keysOf(keyOf(p))
          const now = keys.flatMap((k) => flags.get(k) ?? [])
          for (const f of lit) if (!now.includes(f)) f.value = false
          for (const f of now) f.value = true
          lit = now
        },
        { flush: 'sync', immediate: true }
      )
    )
    return () => scope.stop()
  }
  let stop: (() => void) | undefined = follow()
  let apps = 0
  const isActive = (to: string, prefix?: boolean) => {
    const key = (prefix ? '*' : '') + keyOf(to)
    let flag = flags.get(key)
    if (!flag) {
      const hit = keys.includes(key)
      flags.set(key, (flag = shallowRef(hit)))
      if (hit) lit.push(flag)
    }
    return flag
  }
  const router: Router<R> = {
    location,
    base,
    path,
    match: computed(() => resolve(path.value)),
    navigate: (to, options) => location.navigate(abs(to), options),
    href: (to) => (location.href ? location.href(abs(to)) : abs(to)),
    resolve,
    isActive,
    install(app) {
      app.provide(ROUTER, router as unknown as Router)
      stop ||= follow()
      apps++
      // Vue DevTools: a separate chunk, dropped from production builds as Vue's own hooks are.
      // With __VUE_PROD_DEVTOOLS__ it loads only for visitors with the extension (its hook).
      if (
        (process.env.NODE_ENV !== 'production' ||
          (typeof __VUE_PROD_DEVTOOLS__ !== 'undefined' &&
            __VUE_PROD_DEVTOOLS__ &&
            typeof window !== 'undefined' &&
            '__VUE_DEVTOOLS_GLOBAL_HOOK__' in window)) &&
        typeof window !== 'undefined'
      )
        import('./devtools.js').then((m) =>
          m.devtools(app, router as unknown as Router, routes, flags)
        )
      app.onUnmount(() => {
        if (--apps) return
        stop?.()
        stop = undefined
      })
    },
  }
  return router
}

let fallback: Router | undefined

/** The router provided with `app.use(router)`, or a table-less browser router. */
export const useRouter = <R extends RouteRecord = RouteRecord>(): Router<R> =>
  (inject(ROUTER, null) || (fallback ||= createRouter())) as unknown as Router<R>

/** `[path, navigate]`, path relative to the router base. */
export const useLocation = (): [ComputedRef<string>, Router['navigate']] => {
  const r = useRouter()
  return [r.path, r.navigate]
}

export const PARAMS: InjectionKey<ComputedRef<Params>> = Symbol('wouter-vue params')

/** Params of the closest matched `<Route>`, else of the router match. */
export const useParams = (): ComputedRef<Params> => {
  const injected = inject(PARAMS, null)
  if (injected) return injected
  const r = useRouter()
  return computed(() => r.match.value?.params ?? {})
}

/** Matches one pattern against the current path; `null` when it does not match. */
export const useMatch = (pattern: string | (() => string)): ComputedRef<Params | null> => {
  const r = useRouter()
  return computed(() => {
    const p = r.path.value
    // outside the base nothing matches, as for the route table
    return p[0] === '~' ? null : matchPattern(typeof pattern === 'string' ? pattern : pattern(), p)
  })
}

/** Raw query string without `?`. */
export const useSearch = (): Readonly<Ref<string>> => useRouter().location.search

export const useSearchParams = (): [
  ComputedRef<URLSearchParams>,
  (next: ConstructorParameters<typeof URLSearchParams>[0], options?: NavigateOptions) => void,
] => {
  const r = useRouter()
  const params = computed(() => new URLSearchParams(r.location.search.value))
  return [
    params,
    (next, options) => {
      const q = `${new URLSearchParams(next)}`
      r.navigate(q ? `${r.path.value}?${q}` : r.path.value, options)
    },
  ]
}
