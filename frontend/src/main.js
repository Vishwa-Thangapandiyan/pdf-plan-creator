// The template's design tokens and shared components (frozen v1, docs/DESIGN.md §9).
// Imported first, so a screen's own stylesheet (styles/editor.css) comes after them and wins ties.
import './styles/tokens.css'
import './styles/ui.css'

import { createApp } from 'vue'
import App from './App.vue'
import router from './router'

const app = createApp(App)

app.use(router)

app.mount('#app')
