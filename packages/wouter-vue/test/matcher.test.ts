import { describe, expect, it } from 'vitest'
import { createMatcher, matchPattern, type RouteRecord } from 'wouter-vue'

describe('matchPattern', () => {
  it.each([
    // pattern, path, params | null
    ['/', '/', {}],
    ['/', '', {}],
    ['/', '/a', null],
    ['/about', '/about', {}],
    ['/about', '/about/', {}],
    ['/about', '/ABOUT', {}],
    ['/about', '/about/x', null],
    ['/about', '/abou', null],
    ['/users/:id', '/users/42', { id: '42' }],
    ['/users/:id', '/users', null],
    ['/users/:id', '/users/42/x', null],
    ['/users/:id', '/users/Ab-C', { id: 'Ab-C' }],
    ['/:a/:b', '/x/y', { a: 'x', b: 'y' }],
    ['/users/:id?', '/users', {}],
    ['/users/:id?', '/users/7', { id: '7' }],
    ['/users/:id?/edit', '/users/edit', {}],
    ['/users/:id?/edit', '/users/7/edit', { id: '7' }],
    ['/n/:id(\\d+)', '/n/12', { id: '12' }],
    ['/n/:id(\\d+)', '/n/ab', null],
    ['/:locale([a-z]{2})/test', '/en/test', { locale: 'en' }],
    ['/:locale([a-z]{2})/test', '/EN/test', { locale: 'EN' }],
    ['/:locale([a-z]{2})/test', '/eng/test', null],
    ['/f/:name(a|b)', '/f/b', { name: 'b' }],
    ['/f/:name(a|b)', '/f/ab', null],
    ['*', '/', { '*': '' }],
    ['*', '/a/b/c', { '*': 'a/b/c' }],
    ['/*', '/a', { '*': 'a' }],
    ['/files/*', '/files/a/b.txt', { '*': 'a/b.txt' }],
    ['/files/*', '/files', { '*': '' }],
    ['/files/*rest', '/files/x/y', { rest: 'x/y' }],
    ['/a b', '/a b', {}],
  ])('%s ~ %s', (pattern, path, expected) => {
    expect(matchPattern(pattern, path)).toEqual(expected)
  })

  it('returns a fresh params object per call', () => {
    const a = matchPattern('/u/:id', '/u/1')
    const b = matchPattern('/u/:id', '/u/2')
    expect(a).toEqual({ id: '1' })
    expect(b).toEqual({ id: '2' })
  })
})

describe('createMatcher', () => {
  const home = { path: '/' }
  const users = { path: '/users' }
  const user = { path: '/users/:id' }
  const me = { path: '/users/me' }
  const numeric = { path: '/users/:id(\\d+)' }
  const all = { path: '*' }

  it('static beats param beats wildcard, regardless of order', () => {
    const m = createMatcher([all, user, me, home, users])
    expect(m.match('/users/me')?.chain).toEqual([me])
    expect(m.match('/users/5')?.chain).toEqual([user])
    expect(m.match('/users')?.chain).toEqual([users])
    expect(m.match('/')?.chain).toEqual([home])
    expect(m.match('/nope/x')).toEqual({ params: { '*': 'nope/x' }, chain: [all] })
  })

  it('params with constraints are tried in definition order with backtracking', () => {
    const m = createMatcher([numeric, user])
    expect(m.match('/users/12')?.chain).toEqual([numeric])
    expect(m.match('/users/ab')?.chain).toEqual([user])
  })

  it('backtracks from a static branch to a param branch', () => {
    const a = { path: '/a/b/c' }
    const b = { path: '/a/:x/d' }
    const m = createMatcher([a, b])
    expect(m.match('/a/b/d')).toEqual({ params: { x: 'b' }, chain: [b] })
  })

  it('first definition wins for identical paths', () => {
    const a = { path: '/x' }
    const b = { path: '/x/' }
    expect(createMatcher([a, b]).match('/x')?.chain).toEqual([a])
  })

  it('returns null when nothing matches', () => {
    expect(createMatcher([home]).match('/x')).toBeNull()
    expect(createMatcher([]).match('/')).toBeNull()
  })

  describe('nested routes', () => {
    const child = { path: ':id' }
    const index = { path: '' }
    const abs = { path: '/absolute' }
    const layout: RouteRecord = { path: '/users', children: [index, child, abs] }
    const m = createMatcher([layout])

    it('returns the chain from layout to leaf', () => {
      expect(m.match('/users/3')).toEqual({ params: { id: '3' }, chain: [layout, child] })
    })
    it('index child wins over the bare layout', () => {
      expect(m.match('/users')?.chain).toEqual([layout, index])
    })
    it('child with absolute path keeps its path but stays under the layout', () => {
      expect(m.match('/absolute')?.chain).toEqual([layout, abs])
    })
    it('layout without index child matches alone', () => {
      const l = { path: '/l', children: [{ path: 'x' }] }
      expect(createMatcher([l]).match('/l')?.chain).toEqual([l])
    })
    it('three levels with params at each level', () => {
      const c = { path: ':c' }
      const b = { path: ':b', children: [c] }
      const a = { path: '/:a', children: [b] }
      expect(createMatcher([a]).match('/1/2/3')).toEqual({
        params: { a: '1', b: '2', c: '3' },
        chain: [a, b, c],
      })
    })
  })

  it('scales: 10 000 routes, every one resolves to itself', () => {
    const routes = Array.from({ length: 10_000 }, (_, i) => ({
      path: `/section${i % 50}/page${i}`,
    }))
    const m = createMatcher(routes)
    for (const r of routes) expect(m.match(r.path)?.chain[0]).toBe(r)
  })
})
