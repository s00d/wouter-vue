<script setup lang="ts">
// The demo app: its own router on a memory location, so it never touches the
// address bar of the page. The panel on the right reads the router's state.
import { computed, ref, watch } from 'vue'
import { Link, useRouter, useSearch, View } from 'wouter-vue'
import type { MemoryLocation } from 'wouter-vue/memory'

const router = useRouter()
const search = useSearch()
const url = computed(() => router.path.value + (search.value ? `?${search.value}` : ''))

// the address bar shows the URL; Enter navigates to what was typed
const typed = ref(url.value)
watch(url, (u) => (typed.value = u))
const go = () => router.navigate(typed.value.trim() || '/')
const reset = () => (router.location as MemoryLocation).reset()

const links = [
  ['/', 'Home'],
  ['/users', 'Users'],
  ['/users/42', '/users/42'],
  ['/users/abc', '/users/abc'],
  ['/settings', 'Settings'],
  ['/settings/keys/api', 'Nested'],
  ['/lazy', 'Lazy'],
  ['/old-users', 'Redirect'],
] as const

const loading = ref(false)
const state = computed(() => {
  const m = router.match.value
  return {
    path: router.path.value,
    search: search.value,
    params: m?.params ?? null,
    matched: m?.chain.map((r) => r.path || "''") ?? [],
  }
})
</script>

<template>
  <div class="demo">
    <div class="demo-window">
      <div class="demo-chrome">
        <span class="dots" aria-hidden="true"><i /><i /><i /></span>
        <form class="demo-url" @submit.prevent="go">
          <input v-model="typed" aria-label="Demo address bar" spellcheck="false" />
        </form>
        <button class="demo-reset" title="Reset" aria-label="Reset the demo" @click="reset">
          ↺
        </button>
      </div>
      <nav class="demo-nav">
        <Link v-for="[href, text] in links" :key="href" :href="href" active-class="on">{{
          text
        }}</Link>
      </nav>
      <div class="demo-view">
        <div class="demo-bar" :class="{ on: loading }" />
        <View v-slot="{ Component }">
          <Transition name="demo" mode="out-in">
            <Suspense :key="url" @pending="loading = true" @resolve="loading = false">
              <component :is="Component" />
              <template #fallback><p class="demo-loading">Loading the page…</p></template>
            </Suspense>
          </Transition>
        </View>
      </div>
    </div>
    <aside class="demo-state">
      <h4>Router state</h4>
      <dl>
        <dt>path</dt>
        <dd>{{ state.path }}</dd>
        <dt>search</dt>
        <dd>{{ state.search || '—' }}</dd>
        <dt>params</dt>
        <dd>{{ state.params ? JSON.stringify(state.params) : 'null' }}</dd>
        <dt>matched</dt>
        <dd>
          <span v-for="(p, i) in state.matched" :key="i" class="chip">{{ p }}</span>
        </dd>
      </dl>
    </aside>
  </div>
</template>
