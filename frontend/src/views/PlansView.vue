<script setup>
import { onMounted, ref } from 'vue'
import { fetchHealth } from '@/api/health'

// Step 1 shows only whether the server and database are up.
// The plan register replaces this panel in Step 4 (docs/design/prototypes/dashboard/).
const health = ref(null)
async function check() {
  health.value = null
  health.value = await fetchHealth()
}
onMounted(check)
</script>

<template>
  <div class="app">
    <header class="topbar">
      <RouterLink class="mark" to="/" aria-label="Plan Creator, all plans">
        <svg width="24" height="24" viewBox="0 0 24 24" aria-hidden="true">
          <rect
            x="2.5"
            y="2.5"
            width="19"
            height="19"
            rx="3"
            fill="none"
            stroke="currentColor"
            stroke-width="2"
          />
          <path d="M2.5 13.5h8v8" fill="none" stroke="currentColor" stroke-width="2" />
          <path d="M10.5 13.5a6 6 0 0 1 6-6" fill="none" stroke="currentColor" stroke-width="1.5" />
        </svg>
        <span class="word">Plan Creator</span>
      </RouterLink>
      <nav class="crumbs" aria-label="Breadcrumb">
        <span class="sep" aria-hidden="true">/</span>
        <h1>Plans</h1>
      </nav>
    </header>

    <div class="body body--single">
      <main class="panel library" aria-labelledby="lib-title">
        <div class="library-head">
          <h2 id="lib-title">Saved plans</h2>
        </div>
        <p class="note" :class="{ 'note-error': health && health.state !== 'ok' }" role="status">
          <span v-if="!health">Checking the server…</span>
          <span v-else data-testid="health">{{ health.text }}</span>
          <button
            v-if="health && health.state !== 'ok'"
            class="btn btn-secondary btn-sm"
            @click="check"
          >
            Try again
          </button>
        </p>
      </main>
    </div>
  </div>
</template>

<style scoped>
.mark svg {
  color: var(--ink-blue);
}
.body--single {
  align-content: start;
}
.library-head {
  padding: var(--s-5) var(--s-6) var(--s-3);
}
.library-head h2 {
  font-size: var(--fs-title);
  font-weight: var(--fw-semibold);
}
.note {
  margin: 0 var(--s-6) var(--s-6);
}
</style>
