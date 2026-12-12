<script setup lang="ts">
import { onMounted, ref, watch } from 'vue'
import { Link, useLocation, useRouter, View } from 'wouter-vue'
import { nav, titleOf } from './nav'
import Search from './Search.vue'

const logo = `${import.meta.env.BASE_URL}logo.svg`
const [path] = useLocation()
const router = useRouter()
const menu = ref(false)

// Scroll like a browser, across page transitions: a new page starts at the
// top, Back/Forward return to the position the page had. The browser cannot
// restore it itself, as the old page is still fading out at that moment.
// Each history entry gets a key in history.state: a key we saw before means
// the user went back or forward to it.
const positions = new Map<string, number>()
let entry = ''
const mark = () => {
  entry = Math.random().toString(36).slice(2)
  history.replaceState({ ...history.state, entry }, '')
}
onMounted(() => {
  history.scrollRestoration = 'manual'
  entry = history.state?.entry ?? ''
  if (!entry) mark()
})
let restore: number | undefined // Back/Forward: the saved position
watch(path, (p) => {
  positions.set(entry, scrollY)
  const seen: string | undefined = history.state?.entry
  restore = seen === undefined ? undefined : (positions.get(seen) ?? 0)
  if (seen === undefined) mark()
  else entry = seen
  document.title = titleOf(p)
  menu.value = false
})
// once the new page is in the document (earlier it is too short to scroll)
const place = () => {
  if (restore !== undefined) return scrollTo({ top: restore })
  const target = location.hash && document.getElementById(location.hash.slice(1))
  if (target) target.scrollIntoView()
  else scrollTo({ top: 0 })
}

// Prefetch: when a pointer or focus reaches a site link, load the chunks of
// the page it leads to — router.resolve() gives the records, their
// `component` functions are the lazy loaders. Most pages are ready by the click.
const fetched = new Set<string>()
const prefetch = (e: Event) => {
  const a = (e.target as Element).closest?.('a[href]') as HTMLAnchorElement | null
  if (!a || a.origin !== location.origin || !a.pathname.startsWith(router.base)) return
  const to = a.pathname.slice(router.base.length) || '/'
  if (fetched.has(to)) return
  fetched.add(to)
  for (const r of router.resolve(to)?.chain ?? [])
    if (typeof r.component === 'function') void (r.component as () => Promise<unknown>)()
}
onMounted(() => {
  for (const type of ['pointerover', 'focusin', 'touchstart'])
    addEventListener(type, prefetch, { passive: true })
})

// The top bar: <Suspense> is pending while a lazy page chunk loads.
// idle → loading (creeps to 80%) → done (fills up and fades) → idle
const bar = ref<'idle' | 'loading' | 'done'>('idle')
let reset: ReturnType<typeof setTimeout> | undefined
const pending = () => {
  clearTimeout(reset)
  bar.value = 'loading'
}
const resolved = () => {
  bar.value = 'done'
  reset = setTimeout(() => (bar.value = 'idle'), 500)
}

// back to top, once the page is scrolled down
const scrolled = ref(false)
onMounted(() =>
  addEventListener('scroll', () => (scrolled.value = scrollY > 800), { passive: true })
)

const toTop = () => scrollTo({ top: 0, behavior: 'smooth' })

// theme: system → light → dark; applied before paint by index.html
const themes = ['system', 'light', 'dark'] as const
const theme = ref<(typeof themes)[number]>('system')
onMounted(() => {
  document.title = titleOf(path.value) // dev: no prerendered <title>
  theme.value = (localStorage.getItem('theme') as typeof theme.value) || 'system'
})
const toggle = () => {
  theme.value = themes[(themes.indexOf(theme.value) + 1) % themes.length]
  if (theme.value === 'system') {
    delete document.documentElement.dataset.theme
    localStorage.removeItem('theme')
  } else {
    document.documentElement.dataset.theme = theme.value
    localStorage.setItem('theme', theme.value)
  }
}
</script>

<template>
  <header class="bar">
    <button
      class="icon only-mobile"
      aria-label="Menu"
      aria-controls="sidebar"
      :aria-expanded="menu"
      @click="menu = !menu"
    >
      {{ menu ? '✕' : '☰' }}
    </button>
    <Link href="/" class="logo"><img :src="logo" alt="" width="26" height="26" /> wouter-vue</Link>
    <nav class="top">
      <Link href="/guide/quick-start" :class="{ on: router.isActive('/guide', true).value }"
        >Guide</Link
      >
      <Link href="/api" active-class="on">API</Link>
      <Link href="/performance" active-class="on">Performance</Link>
    </nav>
    <Search />
    <a class="icon" href="https://github.com/s00d/wouter-vue" aria-label="GitHub">
      <svg viewBox="0 0 16 16" width="20" height="20" fill="currentColor">
        <path
          d="M8 0a8 8 0 0 0-2.5 15.6c.4 0 .5-.2.5-.4v-1.5c-2.2.5-2.7-1-2.7-1-.4-.9-.9-1.2-.9-1.2-.7-.5.1-.5.1-.5.8.1 1.2.8 1.2.8.7 1.3 1.9.9 2.3.7.1-.5.3-.9.5-1.1-1.8-.2-3.6-.9-3.6-4 0-.9.3-1.6.8-2.1-.1-.2-.4-1 .1-2.1 0 0 .7-.2 2.2.8a7.5 7.5 0 0 1 4 0c1.5-1 2.2-.8 2.2-.8.4 1.1.2 1.9.1 2.1.5.6.8 1.3.8 2.1 0 3.1-1.9 3.8-3.6 4 .3.3.6.8.6 1.5v2.2c0 .2.1.5.6.4A8 8 0 0 0 8 0Z"
        />
      </svg>
    </a>
    <button class="icon" :aria-label="`Theme: ${theme}`" :title="`Theme: ${theme}`" @click="toggle">
      {{ theme === 'light' ? '☀️' : theme === 'dark' ? '🌙' : '🌓' }}
    </button>
  </header>

  <div class="shell" :class="{ home: path === '/' }">
    <aside v-if="path !== '/' || menu" id="sidebar" class="side" :class="{ open: menu }">
      <section v-for="s in nav" :key="s.title">
        <h4>{{ s.title }}</h4>
        <Link v-for="p in s.pages" :key="p.path" :href="p.path" active-class="on">{{
          p.title
        }}</Link>
      </section>
    </aside>
    <main>
      <div class="progress" :class="bar" aria-hidden="true" />
      <View v-slot="{ Component }">
        <Transition name="page" mode="out-in" @enter="place">
          <Suspense :key="path" @pending="pending" @resolve="resolved">
            <component :is="Component" />
          </Suspense>
        </Transition>
      </View>
    </main>
    <button
      class="to-top"
      :class="{ on: scrolled }"
      aria-label="Back to top"
      :tabindex="scrolled ? 0 : -1"
      @click="toTop"
    >
      ↑
    </button>
  </div>
</template>
