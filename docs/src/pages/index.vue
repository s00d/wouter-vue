<script setup lang="ts">
import { Link } from 'wouter-vue'
import Demo from '../demo/Demo.vue'
import Example from '../home-example.md'

const logo = `${import.meta.env.BASE_URL}logo.svg`

const features = [
  {
    icon: '🪶',
    title: '2.8 KB gzip',
    text: 'Router, links, nested views, params, query and SSR. Typed, ESM, tree-shakable: pay only for what you import.',
  },
  {
    icon: '⚡',
    title: 'Navigation in ~2 µs',
    text: 'A trie matches 1000 routes in under a microsecond; a navigation re-renders only the links whose state changed.',
  },
  {
    icon: '📁',
    title: 'File-based routes',
    text: 'A Vite plugin turns src/pages into a route table that costs a few bytes per page in your bundle.',
  },
  {
    icon: '🧱',
    title: 'Nested layouts',
    text: 'A route table with children and <View> outlets, like you know from vue-router.',
  },
  {
    icon: '🖥️',
    title: 'Server rendering',
    text: 'An in-memory location per request, redirects reported back to the server, hydration without mismatches.',
  },
  {
    icon: '🔍',
    title: 'Vue DevTools',
    text: 'A routes inspector with search by URL, a timeline of navigations and routing tags in the component tree. Zero bytes in production.',
    href: '/guide/devtools',
  },
]
</script>

<template>
  <div class="home-page">
    <section class="hero">
      <img class="hero-logo" :src="logo" alt="" width="88" height="88" />
      <h1>Routing for Vue 3,<br /><span class="grad">without the weight.</span></h1>
      <p>
        A tiny router with a familiar API: route tables, nested layouts, lazy pages, file-based
        routes and SSR — in 2.8&nbsp;KB.
      </p>
      <div class="actions">
        <Link href="/guide/quick-start" class="btn primary">Quick start</Link>
        <Link href="/guide/getting-started" class="btn">Guide</Link>
        <a href="https://github.com/s00d/wouter-vue" class="btn">GitHub</a>
      </div>
      <code class="install">npm i wouter-vue</code>
    </section>

    <section class="features">
      <component
        :is="f.href ? Link : 'div'"
        v-for="f in features"
        :key="f.title"
        class="card"
        :href="f.href"
      >
        <span class="card-icon">{{ f.icon }}</span>
        <h3>{{ f.title }}</h3>
        <p>{{ f.text }}</p>
      </component>
    </section>

    <section class="try">
      <h2>Try it</h2>
      <p>
        A small app with its own router, running in memory on this page. Every link, param, nested
        layout and lazy page below goes through wouter-vue.
      </p>
      <Demo />
    </section>

    <section class="example">
      <h2>Looks like this</h2>
      <Example />
    </section>
  </div>
</template>
