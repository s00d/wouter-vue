import type { RouteRecord } from 'wouter-vue'
import Home from './pages/Home.vue'
import NotFound from './pages/NotFound.vue'
import Search from './pages/Search.vue'
import User from './pages/User.vue'
import Users from './pages/Users.vue'
import Keys from './pages/settings/Keys.vue'
import Profile from './pages/settings/Profile.vue'
import Settings from './pages/settings/Settings.vue'

// extra fields (title) stay on the record and are read back from the match
export const routes: RouteRecord[] = [
  { path: '/', component: Home, title: 'Home' },
  { path: '/users', component: Users, title: 'Users' },
  { path: '/users/:id(\\d+)', component: User, title: 'User' },
  {
    path: '/settings',
    component: Settings,
    title: 'Settings',
    children: [
      { path: '', component: Profile, title: 'Profile' },
      { path: 'keys/:key?', component: Keys, title: 'Keys' },
    ],
  },
  { path: '/search', component: Search, title: 'Search' },
  { path: '/lazy', component: () => import('./pages/Lazy.vue'), title: 'Lazy' },
  { path: '/old-users', component: () => import('./pages/OldUsers.vue') },
  { path: '/*', component: NotFound, title: 'Not found' },
]
