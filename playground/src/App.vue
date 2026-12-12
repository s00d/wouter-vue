<script setup lang="ts">
import { computed } from 'vue'
import { Link, useRouter, View } from 'wouter-vue'

const router = useRouter()
const title = computed(() => router.match.value?.chain.at(-1)?.title as string | undefined)
</script>

<template>
  <nav>
    <Link href="/" active-class="on">Home</Link>
    <Link href="/users" prefix active-class="on">Users</Link>
    <Link href="/settings" prefix active-class="on">Settings</Link>
    <Link href="/search" active-class="on">Search</Link>
    <Link href="/lazy" active-class="on">Lazy</Link>
    <Link href="/old-users">Old link</Link>
    <Link href="/nowhere">Broken link</Link>
  </nav>
  <p class="path">
    <code data-testid="path">{{ router.path.value }}</code> ·
    <span data-testid="title">{{ title }}</span>
  </p>
  <main><View /></main>
</template>

<style>
body {
  margin: 0;
  padding: 24px;
  font:
    16px/1.6 system-ui,
    sans-serif;
}
nav {
  display: flex;
  flex-wrap: wrap;
  gap: 12px;
}
a.on {
  font-weight: 700;
}
.path {
  color: #666;
}
</style>
