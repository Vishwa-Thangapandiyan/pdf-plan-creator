<script setup>
import { computed, ref, watch } from 'vue'
import { fetchPlan } from '@/api/plans'
import AppShell from '@/components/AppShell.vue'
import AppIcon from '@/components/AppIcon.vue'
import EditorPalette from '@/components/editor/EditorPalette.vue'
import EditorCanvas from '@/components/editor/EditorCanvas.vue'
import EditorSide from '@/components/editor/EditorSide.vue'
import '@/styles/editor.css'

// The editor (docs/DESIGN.md §2.1): icon types and pages on the left, the plan in the middle,
// the Agent and Legend panel on the right. At 768–1180px the panel docks under the plan
// (styles/editor.css, copied from the prototype), and it starts closed there. Closing the panel sets
// data-panel="closed" on the frame, and editor.css hides it and gives the plan the room.
const { id } = defineProps({ id: { type: String, required: true } })

const plan = ref(null)
const error = ref('')
const gone = ref(false) // a 404: the plan was deleted, so trying again can't help
const page = ref(1)
const zoom = ref(100)
const tab = ref('agent')
const panelOpen = ref(window.matchMedia?.('(min-width: 1181px)').matches ?? true)

async function load() {
  plan.value = null
  error.value = ''
  gone.value = false
  page.value = 1
  try {
    plan.value = await fetchPlan(id)
  } catch (err) {
    error.value = err.message
    gone.value = err.status === 404
  }
}
watch(() => id, load, { immediate: true })

// Plans made before the API counted pages have page_count null; until PDF.js opens the file
// (next task) they show one page.
const pageCount = computed(() => plan.value?.page_count ?? 1)
const iconCounts = computed(() =>
  Array.from(
    { length: pageCount.value },
    (_, i) => plan.value?.icons.filter((icon) => icon.page_number === i + 1).length ?? 0,
  ),
)
</script>

<template>
  <AppShell
    :crumbs="[{ label: 'Plans', to: '/' }]"
    layout="three"
    :data-panel="panelOpen ? 'open' : 'closed'"
  >
    <template #title>
      <template v-if="plan">{{ plan.name }}</template>
      <template v-else-if="error">Plan not opened</template>
      <span v-else class="skeleton title-bar"><span class="sr">Opening the plan…</span></span>
    </template>

    <template v-if="plan" #actions>
      <div class="tb-group edit-only">
        <button type="button" class="iconbtn" aria-label="Undo" disabled>
          <AppIcon name="undo" />
        </button>
        <button type="button" class="iconbtn" aria-label="Redo" disabled>
          <AppIcon name="redo" />
        </button>
        <span class="divider" aria-hidden="true"></span>
      </div>
      <button
        id="panel-toggle"
        type="button"
        class="iconbtn edit-only"
        aria-controls="side"
        :aria-expanded="panelOpen"
        aria-label="Agent and legend panel"
        title="Agent and legend"
        @click="panelOpen = !panelOpen"
      >
        <AppIcon name="panel" />
      </button>
      <!-- Save plan joins here with saving, in Step 4 -->
    </template>

    <template v-if="plan">
      <EditorPalette v-model:page="page" :page-count="pageCount" :icon-counts="iconCounts" />
      <EditorCanvas
        v-model:page="page"
        v-model:zoom="zoom"
        :page-count="pageCount"
        :icons-on-page="iconCounts[page - 1]"
      />
      <EditorSide v-model:tab="tab" @close="panelOpen = false" />
    </template>

    <!-- loading: the real layout with grey bars, not a spinner (DESIGN.md §9.4) -->
    <template v-else-if="!error">
      <aside class="panel palette" aria-hidden="true">
        <span v-for="n in 6" :key="n" class="skeleton row-bar"></span>
      </aside>
      <main class="canvas" aria-busy="true">
        <div class="stage"><div class="page-loading" role="status">Opening the plan…</div></div>
      </main>
    </template>

    <main v-else class="panel failed">
      <div class="state" role="alert">
        <h2>This plan didn’t open</h2>
        <p>{{ error }}</p>
        <div class="actions">
          <button v-if="!gone" type="button" class="btn btn-primary" @click="load">
            Try again
          </button>
          <RouterLink class="btn" :class="gone ? 'btn-primary' : 'btn-secondary'" to="/">
            Back to plans
          </RouterLink>
        </div>
      </div>
    </main>
  </AppShell>
</template>

<style scoped>
.title-bar {
  display: inline-block;
  width: 180px;
  height: 20px;
  vertical-align: middle;
}
.row-bar {
  display: block;
  height: 28px;
  margin: 0 var(--s-2) var(--s-3);
}
.failed {
  grid-column: 1 / -1;
}
</style>
