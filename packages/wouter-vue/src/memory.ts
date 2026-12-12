import { shallowRef } from 'vue'
import { decode, type Location, split } from './location.js'

export interface MemoryLocation extends Location {
  /** Visited URLs, newest last. */
  readonly history: readonly string[]
  /** Back to the initial URL with a fresh history. */
  reset(): void
}

/** In-memory location for SSR, tests and embedded widgets. `url` may contain `?query`. */
export function memory(url = '/'): MemoryLocation {
  const path = shallowRef('/')
  const search = shallowRef('')
  const history = [url]
  // same path form as browser(): decoded, no #fragment
  const set = (to: string) => {
    const [p, q] = split(to.split('#')[0])
    path.value = decode(p)
    search.value = q
  }
  set(url)
  return {
    path,
    search,
    history,
    navigate(to, { replace } = {}) {
      if (replace) history[history.length - 1] = to
      else history.push(to)
      set(to)
    },
    reset() {
      history.length = 0
      history.push(url)
      set(url)
    },
  }
}
