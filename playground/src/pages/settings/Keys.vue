<script setup lang="ts">
import { Link, useParams } from 'wouter-vue'

const params = useParams()
</script>

<template>
  <h2>Keys</h2>
  <p data-testid="key">{{ params.key ? `Key ${params.key}` : 'No key selected' }}</p>
  <Link href="/settings/keys/7">Key 7</Link>
</template>
