import { createRouter, createWebHistory } from 'vue-router'
import PlansView from '@/views/PlansView.vue'

// One route per screen. The viewer arrives in Step 4.
const router = createRouter({
  history: createWebHistory(import.meta.env.BASE_URL),
  routes: [
    { path: '/', name: 'plans', component: PlansView },
    // Loaded only when opened, so the Plans screen doesn't download PDF.js (about 400kB).
    // props: true hands the :id from the address to the view as its `id` prop.
    {
      path: '/plans/:id/edit',
      name: 'editor',
      component: () => import('@/views/EditorView.vue'),
      props: true,
    },
  ],
})

export default router
