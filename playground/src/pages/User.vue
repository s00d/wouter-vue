<script lang="ts">
let mounts = 0
</script>

<script setup lang="ts">
import { computed } from 'vue'
import { Link, useParams } from 'wouter-vue'

// a param change reuses this component: mounts stays the same
const count = ++mounts
const params = useParams()
const next = computed(() => `/users/${Number(params.value.id) + 1}`)
</script>

<template>
  <h1>User {{ params.id }}</h1>
  <p>Mounted <span data-testid="user-mounts">{{ count }}</span> time(s).</p>
  <Link :href="next">Next user</Link> · <Link href="/users">Back</Link>
</template>
