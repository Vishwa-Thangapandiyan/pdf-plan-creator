import { createApp } from 'vue'
import App from './App.vue'
import router from './router'

// The template's design tokens and shared components (frozen v1, docs/DESIGN.md §9)
import './styles/tokens.css'
import './styles/ui.css'

const app = createApp(App)

app.use(router)

app.mount('#app')
