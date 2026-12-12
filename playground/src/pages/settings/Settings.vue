<script lang="ts">
let mounts = 0
</script>

<script setup lang="ts">
import { Link, View } from 'wouter-vue'

// switching child pages keeps this layout: mounts stays the same
const count = ++mounts
</script>

<template>
  <h1>Settings</h1>
  <p>Layout mounted <span data-testid="layout-mounts">{{ count }}</span> time(s).</p>
  <nav>
    <Link href="/settings" active-class="on">Profile</Link>
    <Link href="/settings/keys" prefix active-class="on">Keys</Link>
  </nav>
  <View />
</template>
