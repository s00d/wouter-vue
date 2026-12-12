import { createApp } from 'vue'
import { createRouter } from 'wouter-vue'
import App from './App.vue'
import { routes } from './routes'

createApp(App).use(createRouter({ routes })).mount('#app')
