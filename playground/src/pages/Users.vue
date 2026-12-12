<script setup lang="ts">
import { Link } from 'wouter-vue'

const ids = [1, 2, 3]
</script>

<template>
  <h1>Users</h1>
  <ul>
    <li v-for="id in ids" :key="id">
      <Link :href="`/users/${id}`" active-class="on">User {{ id }}</Link>
    </li>
    <li><Link href="/users/abc">Invalid id (404)</Link></li>
  </ul>
</template>
