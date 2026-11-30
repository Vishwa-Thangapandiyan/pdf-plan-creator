<script setup>
import AppIcon from '@/components/AppIcon.vue'
import IconSchedule from './IconSchedule.vue'
import PageList from './PageList.vue'

// The side panel: the Agent and Legend tabs, closed with its own ✕ (or the top bar's panel button).
// On a phone only the Legend shows (edit-only parts are hidden there, styles/editor.css).
// The agent arrives in Step 5. The Legend tab holds the icon schedule for the whole plan; in the
// viewer (no left panel) the pages list sits above it.
const {
  icons,
  pageCount,
  pdf = null,
  iconCounts,
  viewing = false,
} = defineProps({
  icons: { type: Array, required: true },
  pageCount: { type: Number, required: true },
  pdf: Object,
  iconCounts: { type: Array, required: true },
  viewing: Boolean,
})
const page = defineModel('page', { type: Number, required: true })
const tab = defineModel('tab', { type: String, required: true })
const emit = defineEmits(['close'])

// ← and → move between the tabs, as a tab list should (only one tab is in the Tab order)
function nextTab(step) {
  const shown = tabs.filter(
    (t) => !t.editOnly || window.matchMedia?.('(min-width: 768px)').matches !== false,
  )
  const at = shown.findIndex((t) => t.id === tab.value)
  tab.value = shown[(at + step + shown.length) % shown.length].id
  document.getElementById(`tab-${tab.value}`)?.focus()
}

const tabs = [
  { id: 'agent', label: 'Agent', editOnly: true },
  { id: 'legend', label: 'Legend', editOnly: false },
]
</script>

<template>
  <aside id="side" class="panel side" aria-label="Agent and legend">
    <div class="tabs" role="tablist">
      <button
        v-for="t in tabs"
        :id="`tab-${t.id}`"
        :key="t.id"
        type="button"
        class="tab"
        :class="{ 'edit-only': t.editOnly }"
        role="tab"
        :aria-selected="tab === t.id"
        :aria-controls="`p-${t.id}`"
        :tabindex="tab === t.id ? 0 : -1"
        @click="tab = t.id"
        @keydown.left.prevent="nextTab(-1)"
        @keydown.right.prevent="nextTab(1)"
      >
        {{ t.label }}
      </button>
      <button
        type="button"
        class="iconbtn iconbtn-sm close edit-only"
        aria-label="Close panel"
        @click="emit('close')"
      >
        <AppIcon name="close" :size="16" />
      </button>
    </div>

    <section
      id="p-agent"
      class="tabpanel edit-only"
      role="tabpanel"
      aria-labelledby="tab-agent"
      :hidden="tab !== 'agent'"
    >
      <div class="thread">
        <p class="scope">
          The agent will read this page and suggest icons. Nothing joins the plan until you accept
          it.
        </p>
      </div>
    </section>

    <section
      id="p-legend"
      class="tabpanel"
      role="tabpanel"
      aria-labelledby="tab-legend"
      :hidden="tab !== 'legend'"
    >
      <IconSchedule :icons="icons" :page-count="pageCount" :page="page">
        <PageList
          v-if="viewing"
          v-model:page="page"
          :pdf="pdf"
          :page-count="pageCount"
          :icon-counts="iconCounts"
        />
      </IconSchedule>
    </section>
  </aside>
</template>
