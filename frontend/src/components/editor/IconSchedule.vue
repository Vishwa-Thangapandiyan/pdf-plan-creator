<script setup>
import { computed, ref } from 'vue'
import { ICON_TYPES } from '@/icon-types'
import IconTile from '@/components/IconTile.vue'
import AppIcon from '@/components/AppIcon.vue'

// The icon schedule (DESIGN.md: the legend as printed on drawings): how many of each icon type
// are on each page and on the whole plan, the current page's column in blue. Like a printed
// legend it lists the icon types the plan uses; a button shows all 22, zeros included. Below it, a note
// when a page has a kitchen stove but no fire extinguisher, worked out from the same counts.
// The note is advice, not a rule: it can be hidden, and it comes back only if the counts change.
const {
  icons,
  pageCount,
  page,
  waiting = 0,
} = defineProps({
  icons: { type: Array, required: true }, // every icon on the plan
  pageCount: { type: Number, required: true },
  page: { type: Number, required: true }, // the page on screen
  waiting: Number, // the agent's suggestions not accepted yet, which aren't counted
})

// One column per page fits the panel up to 3 pages; past that, just the page on screen.
const MAX_PAGE_COLUMNS = 3
const columns = computed(() =>
  pageCount <= MAX_PAGE_COLUMNS ? Array.from({ length: pageCount }, (_, i) => i + 1) : [page],
)

const count = (type, onPage) =>
  icons.filter((i) => (!type || i.icon_type === type) && (!onPage || i.page_number === onPage))
    .length

const allTypes = ref(false)
// the 22 and your own (#29): it grows when the agent makes an icon type
const typeCount = computed(() => Object.keys(ICON_TYPES).length)
const rows = computed(() =>
  Object.keys(ICON_TYPES)
    .filter((type) => allTypes.value || count(type))
    .map((type) => ({
      type,
      label: ICON_TYPES[type].label,
      perPage: columns.value.map((p) => count(type, p)),
      total: count(type),
    })),
)

// pages with a kitchen stove and no fire extinguisher
const gaps = computed(() =>
  Array.from({ length: pageCount }, (_, i) => i + 1).filter(
    (p) => count('kitchen_stove', p) && !count('fire_extinguisher', p),
  ),
)
const coverage = computed(() => {
  const list = gaps.value
  if (!list.length) return ''
  const pages =
    list.length > 1
      ? `Pages ${list.slice(0, -1).join(', ')} and ${list.at(-1)} have`
      : `Page ${list[0]} has`
  return `${pages} a kitchen stove but no fire extinguisher.`
})
const hiddenFor = ref('') // the note's text when it was hidden
</script>

<template>
  <div class="schedule-wrap">
    <slot />
    <div class="schedule-head">
      <h2 id="schedule-title">Icon schedule</h2>
      <span>Whole plan</span>
    </div>
    <table class="schedule" aria-labelledby="schedule-title">
      <thead>
        <tr>
          <th scope="col"><span class="sr">Icon</span></th>
          <th scope="col">Icon type</th>
          <th v-for="p in columns" :key="p" scope="col" :class="{ cur: p === page }">Pg {{ p }}</th>
          <th scope="col">Total</th>
        </tr>
      </thead>
      <tbody>
        <tr v-for="row in rows" :key="row.type">
          <td>
            <IconTile :type="row.type" :size="ICON_TYPES[row.type].kind === 'ink' ? 18 : 16" />
          </td>
          <td>{{ row.label }}</td>
          <td v-for="(n, i) in row.perPage" :key="i" :class="{ cur: columns[i] === page }">
            <span v-if="n">{{ n }}</span
            ><span v-else class="zero">0</span>
          </td>
          <td>
            <span v-if="row.total">{{ row.total }}</span
            ><span v-else class="zero">0</span>
          </td>
        </tr>
      </tbody>
      <tfoot>
        <tr>
          <td></td>
          <td>All icons</td>
          <td v-for="p in columns" :key="p" :class="{ cur: p === page }">{{ count(null, p) }}</td>
          <td>{{ icons.length }}</td>
        </tr>
      </tfoot>
    </table>
    <p class="schedule-foot">
      Counts only icons on the plan<template v-if="waiting"
        >, not the {{ waiting === 1 ? 'suggestion' : `${waiting} suggestions` }} waiting</template
      >.
    </p>
    <button
      type="button"
      class="linkbtn schedule-more"
      :aria-pressed="allTypes"
      @click="allTypes = !allTypes"
    >
      {{ allTypes ? 'Show only icon types on the plan' : `Show all ${typeCount} icon types` }}
    </button>
    <p v-if="coverage && coverage !== hiddenFor" class="note">
      <span>{{ coverage }}</span>
      <button
        type="button"
        class="iconbtn iconbtn-sm"
        aria-label="Hide this note until the counts change"
        @click="hiddenFor = coverage"
      >
        <AppIcon name="close" :size="14" />
      </button>
    </p>
  </div>
</template>
