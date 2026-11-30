import { createRouter, createWebHistory } from 'vue-router'
import PlansView from '@/views/PlansView.vue'

// One route per screen. The editor and viewer arrive in Steps 3 and 4.
const router = createRouter({
  history: createWebHistory(import.meta.env.BASE_URL),
  routes: [{ path: '/', name: 'plans', component: PlansView }],
})

export default router
