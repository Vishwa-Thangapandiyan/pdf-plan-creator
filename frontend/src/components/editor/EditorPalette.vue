<script setup>
import { computed, ref } from 'vue'
import {
  ICON_DRAG_TYPE,
  ICON_GROUPS,
  ICON_TYPES,
  KEYED_TYPES,
  addIconTypes,
  iconTypesIn,
  removeIconType,
} from '@/icon-types'
import { makeIconType, removeIconTypeOnServer } from '@/api/icon-types'
import IconTile from '@/components/IconTile.vue'
import AppIcon from '@/components/AppIcon.vue'
import PageList from './PageList.vue'

// The left panel: the icon types under their headings, with a find box (22 of them don't fit
// without scrolling, so the list scrolls on its own), and the plan's pages below, always in view.
// An icon type is placed two ways: click it (it stays armed: each click on the plan places one,
// until Esc or a second click here), or drag it onto the plan. Each page row shows the page
// itself, drawn small.
// Your own icon types (#29) head the list: the find box makes one when nothing has that name
// ("Make “Harmonium” an icon type"), and each has a remove button, refused while a plan uses it.
const { pdf, pageCount, iconCounts, suggestedCounts, typesInUse } = defineProps({
  pdf: Object, // the PDF.js document, or null while it opens
  pageCount: { type: Number, required: true },
  iconCounts: { type: Array, required: true }, // icons on each page: iconCounts[0] is page 1
  suggestedCounts: { type: Array, default: () => [] }, // the agent's suggestions waiting on each
  typesInUse: { type: Array, default: () => [] }, // icon types on this plan, or that Undo brings back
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

// "wash" shows Washing machine; the headings with nothing left to show are hidden
const find = ref('')
const groups = computed(() =>
  ICON_GROUPS.map((group) => ({ ...group, types: iconTypesIn(group.id, find.value) })).filter(
    (group) => group.types.length,
  ),
)
// ---- your own icon types ----
const making = ref(false)
const ownError = ref('') // the API's sentence when making or removing fails
const asked = computed(() => find.value.trim().replace(/\s+/g, ' '))
const askedLabel = computed(() => asked.value.charAt(0).toUpperCase() + asked.value.slice(1))

// Makes the icon type named in the find box (or finds the one with that name), then arms it, so
// the next click on the plan places one.
async function makeFromFind() {
  making.value = true
  ownError.value = ''
  try {
    const { icon_type: type } = await makeIconType(asked.value)
    if (!type.builtin) addIconTypes([type])
    find.value = ''
    armed.value = type.key
  } catch (err) {
    ownError.value = err.message
  } finally {
    making.value = false
  }
}

async function removeOwn(type) {
  ownError.value = ''
  const { label } = ICON_TYPES[type]
  if (typesInUse.includes(type)) {
    // the server only knows saved icons; this plan's unsaved ones, and Undo's, count too
    ownError.value = `${label} is on this plan, or Undo can bring it back, so it stays.`
    return
  }
  try {
    await removeIconTypeOnServer(type)
    if (armed.value === type) armed.value = null
    removeIconType(type)
  } catch (err) {
    ownError.value = err.message
  }
}

const shortcut = (type) =>
  KEYED_TYPES.includes(type) ? String(KEYED_TYPES.indexOf(type) + 1) : undefined
</script>

<template>
  <aside class="panel palette" aria-label="Icon types and pages">
    <div class="edit-only">
      <label class="sr" for="find-type">Find an icon type</label>
      <input
        id="find-type"
        v-model="find"
        class="input find"
        type="search"
        placeholder="Find an icon type"
        autocomplete="off"
        @keydown.esc.stop="find = ''"
      />
    </div>
    <div class="types edit-only">
      <section
        v-for="group in groups"
        :key="group.id"
        class="group"
        :aria-labelledby="`g-${group.id}`"
      >
        <h2 :id="`g-${group.id}`" class="group-label">{{ group.label }}</h2>
        <div v-for="type in group.types" :key="type" :class="{ own: group.id === 'yours' }">
          <button
            type="button"
            class="item"
            :data-type="type"
            :aria-pressed="armed === type"
            :aria-keyshortcuts="shortcut(type)"
            draggable="true"
            @click="armed = armed === type ? null : type"
            @keydown.enter.prevent="emit('place-centre', type)"
            @dragstart="onDragStart($event, type)"
          >
            <IconTile :type="type" />
            <span>{{ ICON_TYPES[type].label }}</span>
            <span v-if="shortcut(type)" class="key" aria-hidden="true">{{ shortcut(type) }}</span>
            <AppIcon class="grip" name="grip" :size="14" />
          </button>
          <button
            v-if="group.id === 'yours'"
            type="button"
            class="iconbtn iconbtn-sm"
            :aria-label="`Remove the icon type ${ICON_TYPES[type].label}`"
            title="Remove"
            @click="removeOwn(type)"
          >
            <AppIcon name="close" :size="16" />
          </button>
        </div>
      </section>
      <div v-if="!groups.length" class="types-none">
        <p role="status">No icon type called “{{ asked }}”.</p>
        <button
          type="button"
          class="btn btn-secondary btn-sm"
          :disabled="making"
          @click="makeFromFind"
        >
          {{ making ? 'Making…' : `Make “${askedLabel}” an icon type` }}
        </button>
      </div>
      <p v-if="ownError" class="types-error" role="alert">{{ ownError }}</p>
    </div>
    <p class="hint edit-only">
      Drag onto the plan, or click one and then click the plan.
      <button type="button" class="linkbtn" aria-keyshortcuts="Shift+?" @click="emit('shortcuts')">
        Keyboard shortcuts
      </button>
    </p>

    <PageList
      v-model:page="page"
      :pdf="pdf"
      :page-count="pageCount"
      :icon-counts="iconCounts"
      :suggested-counts="suggestedCounts"
    />
  </aside>
</template>
