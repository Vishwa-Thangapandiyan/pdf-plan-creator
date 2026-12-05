<script setup>
import { computed } from 'vue'
import AppIcon from '@/components/AppIcon.vue'
import AgentPanel from './AgentPanel.vue'
import IconSchedule from './IconSchedule.vue'
import PageList from './PageList.vue'

// The side panel: the Agent and Legend tabs, closed with its own ✕ (or the top bar's panel button).
// On a phone only the Legend shows (edit-only parts are hidden there, styles/editor.css).
// The Agent tab is AgentPanel.vue; its badge counts the suggestions waiting to be reviewed. The
// Legend tab holds the icon schedule for the whole plan; in the viewer (no left panel) the pages
// list sits above it.
const {
  icons,
  pageCount,
  pdf = null,
  iconCounts,
  viewing = false,
  planId,
  pageText,
} = defineProps({
  icons: { type: Array, required: true },
  pageCount: { type: Number, required: true },
  pdf: Object,
  iconCounts: { type: Array, required: true },
  viewing: Boolean,
  planId: { type: [String, Number], required: true },
  pageText: { type: Object, required: true }, // this page's text, for the Agent tab
})
const page = defineModel('page', { type: Number, required: true })
const tab = defineModel('tab', { type: String, required: true })
const emit = defineEmits(['close', 'suggest', 'accept', 'reject', 'link', 'select'])

// suggestions not decided yet: the ones on this page are listed, the rest counted
const waiting = computed(() => icons.filter((icon) => icon.suggested))
const placed = computed(() => icons.filter((icon) => !icon.suggested)) // the schedule counts these
const waitingHere = computed(() => waiting.value.filter((icon) => icon.page_number === page.value))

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
        <span
          v-if="t.id === 'agent' && waiting.length"
          class="badge num"
          :aria-label="`${waiting.length} to review`"
          >{{ waiting.length }}</span
        >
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
      <AgentPanel
        v-if="!viewing"
        :plan-id="planId"
        :page="page"
        :text="pageText"
        :suggestions="waitingHere"
        :waiting-elsewhere="waiting.length - waitingHere.length"
        @suggest="emit('suggest', $event)"
        @accept="emit('accept', $event)"
        @reject="emit('reject', $event)"
        @link="emit('link', $event)"
        @select="emit('select', $event)"
      />
    </section>

    <section
      id="p-legend"
      class="tabpanel"
      role="tabpanel"
      aria-labelledby="tab-legend"
      :hidden="tab !== 'legend'"
    >
      <IconSchedule
        :icons="placed"
        :page-count="pageCount"
        :page="page"
        :waiting="viewing ? 0 : waiting.length"
      >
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
