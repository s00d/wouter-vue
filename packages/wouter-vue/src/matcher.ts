import type { Component } from 'vue'

export type Params = Record<string, string>

export interface RouteRecord {
  /** Pattern: `/static`, `/:param`, `/:param?`, `/:param(regex)`, `/*` (rest, key `*`). */
  path: string
  /** Component, or a loader `() => import('./Page.vue')`. */
  component?: Component | (() => Promise<unknown>)
  children?: RouteRecord[]
  /** Any user data (title, guards, …) is kept on the record as is. */
  [key: string]: unknown
}

export interface Match<R extends RouteRecord = RouteRecord> {
  params: Params
  /** Matched records from the outermost layout to the leaf. */
  chain: R[]
}

export interface Matcher<R extends RouteRecord = RouteRecord> {
  match(path: string): Match<R> | null
}

interface ParamEdge {
  k: string
  r?: string
  re?: RegExp
  n: Node
}

interface Node {
  /** static children, keys lower-cased */
  s?: Map<string, Node>
  /** param children, tried in insertion order */
  p?: ParamEdge[]
  /** rest wildcard */
  w?: { k: string; c: RouteRecord[] }
  /** chain of the route ending here */
  c?: RouteRecord[]
}

const PARAM = /^:(\w+)(?:\((.+)\))?(\?)?$/

const split = (path: string): string[] => path.split('/').filter(Boolean)

const decodeSeg = (s: string): string => {
  if (!s.includes('%')) return s
  try {
    return decodeURIComponent(s)
  } catch {
    return s
  }
}

function insert(node: Node, segs: string[], i: number, chain: RouteRecord[]): void {
  if (i === segs.length) {
    node.c ||= chain
    return
  }
  const seg = segs[i]
  const m = PARAM.exec(seg)
  // a wildcard only at the end; `:` only before a valid param name
  if (seg[0] === '*' ? segs[i + 1] : seg[0] === ':' && !m)
    throw Error(`[wouter-vue] bad pattern: ${segs.join('/')}`)
  if (seg[0] === '*') {
    node.w ||= { k: seg.slice(1) || '*', c: chain }
    return
  }
  if (!m) {
    const key = seg.toLowerCase()
    node.s ||= new Map()
    let next = node.s.get(key)
    if (!next) node.s.set(key, (next = {}))
    insert(next, segs, i + 1, chain)
    return
  }
  const [, k, re, optional] = m
  node.p ||= []
  let edge = node.p.find((e) => e.k === k && e.r === re)
  if (!edge)
    node.p.push((edge = { k, r: re, re: re ? new RegExp(`^(?:${re})$`, 'i') : undefined, n: {} }))
  insert(edge.n, segs, i + 1, chain)
  if (optional) insert(node, segs, i + 1, chain)
}

function walk(
  node: Node,
  segs: string[],
  low: string[],
  i: number,
  params: Params
): RouteRecord[] | undefined {
  if (i === segs.length) {
    if (node.c) return node.c
    if (node.w) {
      params[node.w.k] = ''
      return node.w.c
    }
    return
  }
  const s = node.s?.get(low[i])
  const hit = s && walk(s, segs, low, i + 1, params)
  if (hit) return hit
  if (node.p) {
    for (const e of node.p) {
      if (e.re && !e.re.test(segs[i])) continue
      const r = walk(e.n, segs, low, i + 1, params)
      if (r) {
        params[e.k] = segs[i]
        return r
      }
    }
  }
  if (node.w) {
    params[node.w.k] = segs.slice(i).join('/')
    return node.w.c
  }
}

export const join = (a: string, b: string): string => (b[0] === '/' ? b : `${a}/${b}`)

/**
 * Compiles a route table into a segment trie. Matching cost depends on the
 * number of path segments, not on the number of routes.
 * Priority per segment: static > param (in definition order) > wildcard.
 */
export function createMatcher<R extends RouteRecord>(routes: readonly R[]): Matcher<R> {
  const root: Node = {}
  const add = (list: readonly RouteRecord[], prefix: string, parents: RouteRecord[]) => {
    for (const r of list) {
      const full = join(prefix, r.path)
      const chain = [...parents, r]
      // children first: an index child ('') wins over the bare layout
      if (r.children) add(r.children, full, chain)
      insert(root, split(full), 0, chain)
    }
  }
  add(routes, '', [])
  return {
    match(path) {
      // a location keeps `%` and reserved characters encoded: decode once here
      const segs = split(path).map(decodeSeg)
      const params: Params = {}
      const chain = walk(
        root,
        segs,
        segs.map((s) => s.toLowerCase()),
        0,
        params
      )
      return chain ? { params, chain: chain as R[] } : null
    },
  }
}

const cache = new Map<string, Matcher>()

/** Matches one pattern; compiled matchers are cached by pattern. */
export function matchPattern(pattern: string, path: string): Params | null {
  let m = cache.get(pattern)
  if (!m) {
    // ponytail: dropped wholesale when large; dynamic patterns are rare
    if (cache.size > 500) cache.clear()
    cache.set(pattern, (m = createMatcher([{ path: pattern }])))
  }
  return m.match(path)?.params ?? null
}
