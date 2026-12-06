<script setup>
import { ICON_DRAG_TYPE, ICON_TYPES, iconTypesIn } from '@/icon-types'
import IconTile from '@/components/IconTile.vue'
import AppIcon from '@/components/AppIcon.vue'
import PageList from './PageList.vue'

// The left panel: the icon types (safety, then home and site) and the plan's pages.
// An icon type is placed two ways: click it (it stays armed: each click on the plan places one,
// until Esc or a second click here), or drag it onto the plan. Each page row shows the page
// itself, drawn small.
const { pdf, pageCount, iconCounts, suggestedCounts } = defineProps({
  pdf: Object, // the PDF.js document, or null while it opens
  pageCount: { type: Number, required: true },
  iconCounts: { type: Array, required: true }, // icons on each page: iconCounts[0] is page 1
  suggestedCounts: { type: Array, default: () => [] }, // the agent's suggestions waiting on each
})
const page = defineModel('page', { type: Number, required: true })
const armed = defineModel('armed', { type: String, default: null })
// place-centre: Enter on an icon type places one at the centre of the view (DESIGN.md §2.1)
const emit = defineEmits(['shortcuts', 'place-centre'])

// IconLayer.vue reads this when the icon type is dropped on the plan. (Native drag and drop:
// on a touch tablet, click-to-place does the same job.)
function onDragStart(event, type) {
  armed.value = null
  event.dataTransfer.setData(ICON_DRAG_TYPE, type)
  event.dataTransfer.effectAllowed = 'copy'
}

const order = Object.keys(ICON_TYPES) // keys 1–6 choose these (editor/shortcuts.js)
const groups = [
  { id: 'safety', label: 'Safety icons' },
  { id: 'home', label: 'Home and site' },
]
</script>

<template>
  <aside class="panel palette" aria-label="Icon types and pages">
    <section
      v-for="group in groups"
      :key="group.id"
      class="group edit-only"
      :aria-labelledby="`g-${group.id}`"
    >
      <h2 :id="`g-${group.id}`" class="group-label">{{ group.label }}</h2>
      <button
        v-for="type in iconTypesIn(group.id)"
        :key="type"
        type="button"
        class="item"
        :data-type="type"
        :aria-pressed="armed === type"
        :aria-keyshortcuts="String(order.indexOf(type) + 1)"
        draggable="true"
        @click="armed = armed === type ? null : type"
        @keydown.enter.prevent="emit('place-centre', type)"
        @dragstart="onDragStart($event, type)"
      >
        <IconTile :type="type" />
        <span>{{ ICON_TYPES[type].label }}</span>
        <AppIcon class="grip" name="grip" :size="14" />
      </button>
      <p v-if="group.id === 'home'" class="hint">
        Drag onto the plan, or click one and then click the plan.
        <button
          type="button"
          class="linkbtn"
          aria-keyshortcuts="Shift+?"
          @click="emit('shortcuts')"
        >
          Keyboard shortcuts
        </button>
      </p>
    </section>

    <PageList
      v-model:page="page"
      :pdf="pdf"
      :page-count="pageCount"
      :icon-counts="iconCounts"
      :suggested-counts="suggestedCounts"
    />
  </aside>
</template>
