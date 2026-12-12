import { beforeEach, describe, expect, it } from 'vitest'
import { browser } from 'wouter-vue'
import { hash } from 'wouter-vue/hash'
import { memory } from 'wouter-vue/memory'
import { traverse } from './traverse'

beforeEach(() => {
  history.replaceState(null, '', '/')
})

describe('browser()', () => {
  it('is a singleton', () => {
    expect(browser()).toBe(browser())
  })

  it('reads decoded path and raw search', () => {
    history.pushState(null, '', '/caf%C3%A9/a%20b?q=a%26b&x=1')
    const loc = browser()
    expect(loc.path.value).toBe('/café/a b')
    expect(loc.search.value).toBe('q=a%26b&x=1')
  })

  it('keeps a malformed path as is', () => {
    history.pushState(null, '', '/%E0%A4%A')
    expect(browser().path.value).toBe('/%E0%A4%A')
  })

  it('navigate pushes and replaces with state', () => {
    const loc = browser()
    const before = history.length
    loc.navigate('/a', { state: { n: 1 } })
    expect(location.pathname).toBe('/a')
    expect(history.state).toEqual({ n: 1 })
    expect(history.length).toBe(before + 1)
    loc.navigate('/b', { replace: true })
    expect(history.length).toBe(before + 1)
    expect(loc.path.value).toBe('/b')
    expect(history.state).toBeNull()
  })

  it('sees pushState/replaceState made by other code', () => {
    const loc = browser()
    history.pushState(null, '', '/external?x=1')
    expect(loc.path.value).toBe('/external')
    expect(loc.search.value).toBe('x=1')
    history.replaceState(null, '', '/ext2')
    expect(loc.path.value).toBe('/ext2')
  })

  it('updates on popstate', () => {
    const loc = browser()
    history.pushState(null, '', '/one')
    history.pushState(null, '', '/two')
    traverse('/one')
    expect(loc.path.value).toBe('/one')
  })

  it('patches history only once (no stacking on repeated calls)', () => {
    const fn = history.pushState
    browser()
    browser()
    expect(history.pushState).toBe(fn)
  })

  it('has no href mapping', () => {
    expect(browser().href).toBeUndefined()
  })
})

describe('hash()', () => {
  it('is a singleton with # href mapping', () => {
    expect(hash()).toBe(hash())
    expect(hash().href?.('/a')).toBe('#/a')
  })

  it('reads path from the hash; leading #, / are optional', () => {
    const loc = hash()
    // set the URL silently, then fire the event the browser would fire
    const change = (h: string) => {
      history.replaceState(null, '', h)
      dispatchEvent(new HashChangeEvent('hashchange'))
    }
    change('#/users/1')
    expect(loc.path.value).toBe('/users/1')
    change('#x')
    expect(loc.path.value).toBe('/x')
  })

  it('navigate sets hash and search, keeps pathname, clears an old query', () => {
    const loc = hash()
    history.replaceState(null, '', '/app?old=1')
    loc.navigate('/a/b')
    expect(location.pathname).toBe('/app')
    expect(location.search).toBe('')
    expect(location.hash).toBe('#/a/b')
    expect(loc.path.value).toBe('/a/b')
    loc.navigate('/c?q=2', { replace: true, state: 5 })
    expect(location.search).toBe('?q=2')
    expect(loc.search.value).toBe('q=2')
    expect(loc.path.value).toBe('/c')
    expect(history.state).toBe(5)
  })

  it('decodes the hash path', () => {
    const loc = hash()
    loc.navigate('/a%20b')
    expect(loc.path.value).toBe('/a b')
  })
})

describe('memory()', () => {
  it('defaults to /', () => {
    const m = memory()
    expect(m.path.value).toBe('/')
    expect(m.search.value).toBe('')
    expect(m.history).toEqual(['/'])
  })

  it('splits the initial url', () => {
    const m = memory('/a?x=1')
    expect(m.path.value).toBe('/a')
    expect(m.search.value).toBe('x=1')
  })

  it('records pushes and replaces', () => {
    const m = memory('/a')
    m.navigate('/b?y=2')
    expect([m.path.value, m.search.value]).toEqual(['/b', 'y=2'])
    m.navigate('/c', { replace: true })
    expect(m.history).toEqual(['/a', '/c'])
    expect(m.search.value).toBe('')
  })

  it('reset restores the initial url and history', () => {
    const m = memory('/start?s=1')
    const h = m.history
    m.navigate('/x')
    m.reset()
    expect(m.history).toBe(h)
    expect(m.history).toEqual(['/start?s=1'])
    expect([m.path.value, m.search.value]).toEqual(['/start', 's=1'])
  })

  it('instances are independent', () => {
    const a = memory('/a')
    const b = memory('/b')
    a.navigate('/x')
    expect(b.path.value).toBe('/b')
  })
})
