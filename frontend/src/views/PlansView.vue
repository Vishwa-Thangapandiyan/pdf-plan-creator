<script setup>
import { onMounted, ref } from 'vue'
import { fetchHealth } from '@/api/health'
import AppShell from '@/components/AppShell.vue'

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
  <AppShell title="Plans">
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
  </AppShell>
</template>

<style scoped>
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
