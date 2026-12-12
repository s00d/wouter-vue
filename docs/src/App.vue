<script setup lang="ts">
import { onMounted, ref, watch } from 'vue'
import { Link, useLocation, useRouter, View } from 'wouter-vue'
import { nav, titleOf } from './nav'

const [path] = useLocation()
const router = useRouter()
const menu = ref(false)

// one place reacts to navigation: title, scroll, mobile menu.
// Back/Forward keep the position the browser restores.
// The flag lives until the path watcher has run: Vue queued it before this
// microtask, when the router synced the path in its own popstate listener.
let back = false
onMounted(() =>
  addEventListener('popstate', () => {
    back = true
    queueMicrotask(() => (back = false))
  })
)
watch(path, (p) => {
  document.title = titleOf(p)
  menu.value = false
  if (!back && !location.hash) scrollTo({ top: 0 })
})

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
    <Link href="/" class="logo"><span>🧭</span> wouter-vue</Link>
    <nav class="top">
      <Link href="/guide/getting-started" :class="{ on: router.isActive('/guide', true).value }"
        >Guide</Link
      >
      <Link href="/api" active-class="on">API</Link>
      <Link href="/performance" active-class="on">Performance</Link>
    </nav>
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
      <View />
    </main>
  </div>
</template>
