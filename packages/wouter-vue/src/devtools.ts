// Vue DevTools integration, loaded by `router.install` in development only:
// a "Routes" inspector, a "Navigations" timeline layer and routing tags and
// state in the component tree.
import { setupDevToolsPlugin } from '@vue/devtools-api'
import {
  type App,
  type ComponentInternalInstance,
  effectScope,
  getCurrentInstance,
  type ShallowRef,
  watch,
} from 'vue'
import { DEPTH, Link, Redirect, resolve, Route, View } from './components.js'
import type { Location } from './location.js'
import { join, matchPattern, type RouteRecord } from './matcher.js'
import type { Router } from './router.js'

type Api = Parameters<Parameters<typeof setupDevToolsPlugin>[1]>[0]
type Kind = 'initial' | 'push' | 'replace' | 'redirect' | 'history'
type Tag = { label: string; textColor: number; backgroundColor: number; tooltip?: string }
interface Node {
  id: string
  label: string
  tags: Tag[]
  children?: Node[]
}

const PINK = 0xec4899
const BLUE = 0x2563eb
const LIME = 0x84cc16
const CYAN = 0x22d3ee
const ORANGE = 0xfb923c
const GRAY = 0x666666
const RED = 0xfee2e2
const tag = (label: string, backgroundColor: number, tooltip?: string, textColor = 0): Tag => ({
  label,
  textColor,
  backgroundColor,
  tooltip,
})
const show = (display: string, value: unknown, tooltip?: string) => ({
  _custom: { type: null, readOnly: true, display, tooltip, value },
})

const isLazy = (r: RouteRecord) => typeof r.component === 'function'
const isCatchAll = (r: RouteRecord) => r.path.includes('*')
/** The record's own fields: title, guards… */
const extras = (r: RouteRecord) =>
  Object.entries(r).filter(([k]) => !['path', 'component', 'children'].includes(k))

const componentName = (r: RouteRecord) => {
  const c = r.component as { name?: string; __name?: string } | undefined
  if (!c) return '(none)'
  if (isLazy(r)) return '() => import(…)'
  return c.name || c.__name || '(anonymous)'
}

/** URL of a location: path and query. */
const urlOf = (l: Location) => l.path.value + (l.search.value ? `?${l.search.value}` : '')

// The last navigation made through each location, so a router tells its own
// push/replace (and redirects) from Back/Forward and plain History API calls.
const last = new WeakMap<Location, { kind: Kind; url: string; seq: number }>()
let seq = 0
/** Wraps `l.navigate` once; returns the number of its last navigation. */
const track = (l: Location) => {
  const known = last.get(l)
  if (known) return known.seq
  last.set(l, { kind: 'initial', url: urlOf(l), seq: 0 })
  const navigate = l.navigate
  ;(l as { navigate: Location['navigate'] }).navigate = (to, options) => {
    navigate(to, options)
    // a <Redirect> navigates from its onBeforeMount hook
    const redirect = getCurrentInstance()?.type === Redirect
    last.set(l, {
      kind: redirect ? 'redirect' : options?.replace ? 'replace' : 'push',
      url: urlOf(l),
      seq: ++seq,
    })
  }
  return 0
}
let plugins = 0

export function devtools(
  app: App,
  router: Router,
  routes: readonly RouteRecord[],
  flags: Map<string, ShallowRef<boolean>>
): void {
  const n = plugins++
  // devtools-kit calls a plugin registered after mount twice: at once and again
  // from its buffer when it registers the app
  let ready = false
  setupDevToolsPlugin(
    {
      id: `wouter-vue${n ? `.${n}` : ''}`,
      label: 'wouter-vue',
      packageName: 'wouter-vue',
      homepage: 'https://s00d.github.io/wouter-vue/',
      logo: 'https://s00d.github.io/wouter-vue/logo.svg',
      componentStateTypes: ['Routing'],
      app,
    },
    (api) => {
      if (ready) return
      ready = true
      setup(api, app, router, routes, flags, n)
    }
  )
}

function setup(
  api: Api,
  app: App,
  router: Router,
  routes: readonly RouteRecord[],
  flags: Map<string, ShallowRef<boolean>>,
  n = 0
): void {
  const suffix = n ? ` ${n}` : ''
  const inspector = `wouter-vue:routes:${n}`
  const layer = `wouter-vue:navigations:${n}`
  const CURRENT = '~current'

  // the table, flattened once: id and full path of each record
  const info = new Map<RouteRecord, { id: string; full: string; parent?: RouteRecord }>()
  const byId = new Map<string, RouteRecord>()
  const walk = (list: readonly RouteRecord[], prefix: string, parent?: RouteRecord) =>
    list.forEach((record) => {
      const full = join(prefix, record.path)
      const id = `r${byId.size}`
      byId.set(id, record)
      info.set(record, { id, full: full.length > 1 ? full.replace(/\/$/, '') : full, parent })
      if (record.children) walk(record.children, full, record)
    })
  walk(routes, '')
  const fullOf = (r?: RouteRecord) => (r && info.get(r)?.full) ?? ''

  // ---- Routes inspector
  api.addInspector({
    id: inspector,
    label: `Routes${suffix}`,
    icon: 'alt_route',
    treeFilterPlaceholder: 'Search routes or a URL: /users/7',
  })

  const tree = (filter: string): Node[] => {
    const f = filter.trim().toLowerCase()
    const chain = router.match.value?.chain ?? []
    const probe = f[0] === '/' ? (router.resolve(f)?.chain ?? []) : []
    const build = (list: readonly RouteRecord[]): Node[] =>
      list.flatMap((record) => {
        const { id, full } = info.get(record) ?? { id: '', full: '' }
        const children = record.children ? build(record.children) : []
        const hit = probe.includes(record)
        if (f && !hit && !children.length && !full.toLowerCase().includes(f)) return []
        const tags: Tag[] = []
        if (typeof record.name === 'string') tags.push(tag(record.name, CYAN))
        if (hit) tags.push(tag('matches', PINK, `Matched by ${f}`))
        if (chain.at(-1) === record) tags.push(tag('exact', LIME, 'Renders the current page'))
        else if (chain.includes(record))
          tags.push(tag('active', BLUE, 'A layout of the current page'))
        if (isLazy(record)) tags.push(tag('lazy', ORANGE, 'Loaded on the first visit'))
        if (isCatchAll(record)) tags.push(tag('catch-all', GRAY, undefined, 0xffffff))
        return [{ id, label: full, tags, ...(children.length && { children }) }]
      })
    const m = router.match.value
    const current: Node = {
      id: CURRENT,
      label: `Current location: ${urlOf(router.location)}`,
      tags: m ? [] : [tag('no match', RED, 'No route matches this path', 0xb91c1c)],
    }
    return [current, ...build(routes)]
  }

  const currentState = () => {
    const m = router.match.value
    const links = [...flags].map(([key, flag]) => ({
      target: key[0] === '*' ? key.slice(1) : key,
      prefix: key[0] === '*',
      active: flag.value,
    }))
    return {
      location: [
        { key: 'path', value: router.path.value, editable: true },
        { key: 'search', value: router.location.search.value, editable: true },
        { key: 'base', value: router.base || '(none)' },
        { key: 'href', value: router.href(urlOf(router.location)) },
      ],
      match: m
        ? [
            { key: 'params', value: m.params },
            {
              key: 'matched',
              value: show(m.chain.map(fullOf).join(' › '), m.chain.map(fullOf), 'Layouts to page'),
            },
          ]
        : [{ key: 'matched', value: null }],
      'active links': [
        {
          key: 'tracked',
          value: show(
            `${links.filter((l) => l.active).length} active of ${links.length}`,
            links,
            'Targets of isActive(): <Link>s and your own calls'
          ),
        },
        ...links
          .filter((l) => l.active)
          .map((l) => ({ key: l.target, value: l.prefix ? 'active (prefix)' : 'active' })),
      ],
    }
  }

  const recordState = (id: string) => {
    const record = byId.get(id)
    const entry = record && info.get(record)
    if (!entry) return {}
    const { full, parent } = entry
    const params = [...record.path.matchAll(/:(\w+)(?:\([^)]*\))?(\?)?|\*(\w*)/g)].map((p) =>
      p[3] !== undefined ? `*${p[3] || ''}` : `${p[1]}${p[2] ?? ''}`
    )
    const chain = router.match.value?.chain ?? []
    return {
      record: [
        { key: 'path', value: record.path },
        { key: 'full path', value: full },
        ...(params.length ? [{ key: 'params', value: params }] : []),
        { key: 'component', value: componentName(record) },
        ...(parent ? [{ key: 'layout', value: fullOf(parent) }] : []),
        ...(record.children ? [{ key: 'children', value: record.children.map(fullOf) }] : []),
        {
          key: 'state',
          value: chain.at(-1) === record ? 'exact' : chain.includes(record) ? 'active' : 'inactive',
        },
      ],
      ...(extras(record).length && {
        data: extras(record).map(([key, value]) => ({ key, value })),
      }),
    }
  }

  api.on.getInspectorTree((payload) => {
    if (payload.app === app && payload.inspectorId === inspector)
      payload.rootNodes = tree(payload.filter ?? '')
  })
  api.on.getInspectorState((payload) => {
    if (payload.app === app && payload.inspectorId === inspector)
      payload.state = payload.nodeId === CURRENT ? currentState() : recordState(payload.nodeId)
  })
  // the current path and query are editable: an edit navigates
  api.on.editInspectorState((payload) => {
    if (payload.app !== app || payload.inspectorId !== inspector || payload.nodeId !== CURRENT)
      return
    const value = String(payload.state.value ?? '')
    const [field] = payload.path
    if (field === 'path')
      router.navigate(
        value + (router.location.search.value ? `?${router.location.search.value}` : '')
      )
    if (field === 'search')
      router.navigate(
        value ? `${router.path.value}?${value.replace(/^\?/, '')}` : router.path.value
      )
  })

  // ---- component tree: tags and a "Routing" state section
  const own = (c: ComponentInternalInstance) => c.appContext.app === app
  api.on.visitComponentTree(({ treeNode, componentInstance: c }) => {
    if (!c || !own(c)) return
    if (c.type === View) {
      const depth =
        (c as unknown as { provides: Record<symbol, number> }).provides[DEPTH as symbol] - 1
      const record = router.match.value?.chain[depth]
      treeNode.tags.push(
        record
          ? tag(fullOf(record), PINK, 'Rendered by this <View>')
          : tag('empty', GRAY, 'No route at this depth', 0xffffff)
      )
    } else if (c.type === Link) {
      const to = String(c.props.href ?? c.props.to ?? '')
      const exact = router.isActive(to).value
      const active = exact || (c.props.prefix ? router.isActive(to, true).value : false)
      treeNode.tags.push(
        tag(
          to,
          exact ? LIME : active ? BLUE : ORANGE,
          exact ? 'Exactly active' : active ? 'Active' : ''
        )
      )
    } else if (c.type === Route) {
      const pattern = String(c.props.path)
      const hit = router.path.value[0] !== '~' && matchPattern(pattern, router.path.value)
      treeNode.tags.push(
        tag(pattern, hit ? LIME : GRAY, hit ? 'Matches' : 'Does not match', hit ? 0 : 0xffffff)
      )
    }
  })
  api.on.inspectComponent(({ componentInstance: c, instanceData }) => {
    if (!c || !instanceData || !own(c)) return
    const state = instanceData.state as {
      type: string
      key: string
      value: unknown
      editable: boolean
    }[]
    const add = (key: string, value: unknown) =>
      state.push({ type: 'Routing', key, value, editable: false })
    const m = router.match.value
    add(
      'route',
      show(urlOf(router.location), {
        path: router.path.value,
        search: router.location.search.value,
        params: m?.params ?? {},
      })
    )
    if (c.type === View) {
      const depth =
        (c as unknown as { provides: Record<symbol, number> }).provides[DEPTH as symbol] - 1
      add('depth', depth)
      add('record', fullOf(m?.chain[depth]) || null)
    } else if (c.type === Link) {
      const to = String(c.props.href ?? c.props.to ?? '')
      add('target', to)
      add('href', router.href(to))
      add('active', router.isActive(to, Boolean(c.props.prefix)).value)
      add('exact', router.isActive(to).value)
    } else if (c.type === Route) {
      add('pattern', c.props.path)
      add(
        'params',
        router.path.value[0] === '~' ? null : matchPattern(String(c.props.path), router.path.value)
      )
    }
  })

  // ---- timeline
  api.addTimelineLayer({ id: layer, label: `Navigations${suffix}`, color: 0x42b883 })
  let seen = track(router.location)
  let id = 0
  let from = urlOf(router.location)
  const loaded = new WeakSet<RouteRecord>()

  const event = (kind: Kind) => {
    const url = urlOf(router.location)
    const m = router.match.value
    const leaf = m?.chain.at(-1)
    const groupId = `${n}:${id++}`
    api.addTimelineEvent({
      layerId: layer,
      event: {
        time: api.now(),
        title: url,
        subtitle: !m
          ? `${kind} · no match`
          : leaf && isCatchAll(leaf)
            ? `${kind} · catch-all`
            : kind,
        logType: !m || (leaf && isCatchAll(leaf)) ? 'warning' : 'default',
        groupId,
        data: {
          kind,
          from,
          to: url,
          params: m?.params ?? {},
          matched: m ? m.chain.map(fullOf) : null,
        },
      },
    })
    from = url
    // lazy pages: when their code arrives, or why it did not
    const started = api.now()
    for (const record of m?.chain ?? []) {
      if (!isLazy(record) || loaded.has(record)) continue
      loaded.add(record)
      const C = resolve(record.component) as { __asyncLoader?: () => Promise<unknown> }
      C.__asyncLoader?.().then(
        () => done(record, url, groupId, started),
        (error: unknown) => done(record, url, groupId, started, error)
      )
    }
  }
  const done = (
    record: RouteRecord,
    url: string,
    groupId: string,
    started: number,
    error?: unknown
  ) => {
    const time = api.now()
    api.addTimelineEvent({
      layerId: layer,
      event: {
        time,
        title: error ? `Failed to load ${fullOf(record)}` : `Loaded ${fullOf(record)}`,
        subtitle: `${time - started} ms`,
        logType: error ? 'error' : 'default',
        groupId,
        data: { record: fullOf(record), url, ms: time - started, ...(error ? { error } : {}) },
      },
    })
  }

  const scope = effectScope(true)
  scope.run(() =>
    watch(
      () => urlOf(router.location),
      (url) => {
        const op = last.get(router.location)
        const kind = op && op.seq !== seen && op.url === url ? op.kind : 'history'
        seen = op?.seq ?? seen
        event(kind)
        api.notifyComponentUpdate()
        api.sendInspectorTree(inspector)
        api.sendInspectorState(inspector)
      }
    )
  )
  app.onUnmount(() => scope.stop())
  event('initial')
  api.sendInspectorTree(inspector)
  api.sendInspectorState(inspector)
}
