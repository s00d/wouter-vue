<script setup lang="ts">
import { computed } from 'vue'
import { useSearchParams } from 'wouter-vue'

const [query, setQuery] = useSearchParams()
const q = computed({
  get: () => query.value.get('q') ?? '',
  // replace: typing does not add a history entry per key
  set: (v) => setQuery(v ? { q: v } : {}, { replace: true }),
})
</script>

<template>
  <h1>Search</h1>
  <input v-model="q" placeholder="query" aria-label="query" />
  <p data-testid="query">{{ q ? `Results for “${q}”` : 'Type to search' }}</p>
</template>
