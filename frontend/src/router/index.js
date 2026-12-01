import { createRouter, createWebHistory } from 'vue-router'
import PlansView from '@/views/PlansView.vue'

// One route per screen.
const router = createRouter({
  history: createWebHistory(import.meta.env.BASE_URL),
  routes: [
    { path: '/', name: 'plans', component: PlansView },
    // Loaded only when opened, so the Plans screen doesn't download PDF.js (about 400kB).
    // props: true hands the :id from the address to the view as its `id` prop.
    // The viewer: the same screen as the editor, read-only (DESIGN.md §2)
    {
      path: '/plans/:id',
      name: 'viewer',
      component: () => import('@/views/EditorView.vue'),
      props: (route) => ({ id: route.params.id, mode: 'view' }),
    },
    {
      path: '/plans/:id/edit',
      name: 'editor',
      component: () => import('@/views/EditorView.vue'),
      props: true,
    },
  ],
})

export default router
