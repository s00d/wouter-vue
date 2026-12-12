```ts
import { createApp } from 'vue'
import { createRouter } from 'wouter-vue'
import App from './App.vue'

const router = createRouter({
  routes: [
    { path: '/', component: () => import('./Home.vue') },
    { path: '/users/:id', component: () => import('./User.vue') },
    { path: '/*', component: () => import('./NotFound.vue') },
  ],
})

createApp(App).use(router).mount('#app')
```

```vue
<!-- App.vue -->
<script setup lang="ts">
import { Link, View } from 'wouter-vue'
</script>

<template>
  <nav>
    <Link href="/" active-class="on">Home</Link>
    <Link href="/users/1" active-class="on">Alice</Link>
  </nav>
  <View />
</template>
```
