<script setup lang="ts">
// Mounts the demo as a separate Vue app with its own router, the way an
// embedded widget would: two routers on one page, each with its location.
import { type App, createApp, onBeforeUnmount, onMounted, useTemplateRef } from 'vue'
import { createRouter } from 'wouter-vue'
import { memory } from 'wouter-vue/memory'
import DemoApp from './DemoApp.vue'
import { routes } from './routes'

const el = useTemplateRef('el')
let app: App | undefined
onMounted(() => {
  if (!el.value) return
  app = createApp(DemoApp).use(createRouter({ routes, location: memory('/') }))
  app.mount(el.value)
})
onBeforeUnmount(() => app?.unmount())
</script>

<template>
  <!-- client only: the server renders the empty frame -->
  <div ref="el" class="demo-host" />
</template>
