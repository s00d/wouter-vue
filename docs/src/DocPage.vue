<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import { Link, useRouter } from 'wouter-vue'
import { pages } from './nav'

defineProps<{ toc: { id: string; text: string }[] }>()

const router = useRouter()
// the router also matches /Guide/Routes/ : compare the same way
const index = computed(() => {
  const here = router.path.value.replace(/(.)\/$/, '$1').toLowerCase()
  return pages.findIndex((p) => p.path === here)
})
const prev = computed(() => pages[index.value - 1])
const edit = computed(() => {
  const page = pages[index.value]
  return page && `https://github.com/s00d/wouter-vue/edit/main/docs/src/pages${page.path}.md`
})
const next = computed(() => pages[index.value + 1])

// Links inside markdown are plain <a>: route site links through the router,
// and handle the copy buttons of code blocks.
const onClick = (e: MouseEvent) => {
  const el = e.target as HTMLElement
  const copy = el.closest('.copy')
  if (copy) {
    navigator.clipboard.writeText(copy.nextElementSibling?.textContent ?? '').then(
      () => {
        copy.textContent = 'Copied'
        setTimeout(() => (copy.textContent = 'Copy'), 1500)
      },
      () => (copy.textContent = 'Copy failed')
    )
    return
  }
  const a = el.closest('a')
  if (
    !a ||
    e.defaultPrevented ||
    e.button ||
    e.metaKey ||
    e.ctrlKey ||
    e.shiftKey ||
    e.altKey ||
    a.target ||
    a.hasAttribute('download')
  )
    return
  const url = new URL(a.href)
  if (url.origin !== location.origin || (url.pathname === location.pathname && url.hash)) return
  e.preventDefault()
  // `~`: the href already contains the base
  router.navigate(`~${url.pathname}${url.search}${url.hash}`)
}

// highlight the section being read in "On this page"
const current = ref('')
let observer: IntersectionObserver | undefined
onMounted(() => {
  observer = new IntersectionObserver(
    (entries) => {
      for (const e of entries) if (e.isIntersecting) current.value = e.target.id
    },
    { rootMargin: '-80px 0px -70% 0px' }
  )
  for (const h of document.querySelectorAll('.doc h2')) observer.observe(h)
  if (location.hash) document.getElementById(location.hash.slice(1))?.scrollIntoView()
})
onBeforeUnmount(() => observer?.disconnect())
</script>

<template>
  <div class="page">
    <article class="doc" @click="onClick">
      <slot />
      <a v-if="edit" class="edit" :href="edit" target="_blank" rel="noopener"
        >Edit this page on GitHub</a
      >
      <footer v-if="prev || next" class="pager">
        <Link v-if="prev" :href="prev.path" class="prev"
          ><small>Previous</small>{{ prev.title }}</Link
        >
        <Link v-if="next" :href="next.path" class="next"><small>Next</small>{{ next.title }}</Link>
      </footer>
    </article>
    <nav v-if="toc.length" class="toc">
      <h4>On this page</h4>
      <a v-for="h in toc" :key="h.id" :href="`#${h.id}`" :class="{ on: current === h.id }">{{
        h.text
      }}</a>
    </nav>
  </div>
</template>
