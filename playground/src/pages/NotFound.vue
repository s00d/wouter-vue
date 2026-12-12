<script setup lang="ts">
import { Link, useParams } from 'wouter-vue'

const params = useParams()
</script>

<template>
  <h1>404</h1>
  <p>Nothing at <code>/{{ params['*'] }}</code>. <Link href="/">Home</Link></p>
</template>
