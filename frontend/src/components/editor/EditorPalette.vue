<script setup>
import { ICON_TYPES, iconTypesIn } from '@/icon-types'
import IconTile from '@/components/IconTile.vue'
import AppIcon from '@/components/AppIcon.vue'

// The left panel: the icon types (safety, then home and site) and the plan's pages.
// Placing icons is wired in a later task; the page list already switches pages.
const { pageCount, iconCounts } = defineProps({
  pageCount: { type: Number, required: true },
  iconCounts: { type: Array, required: true }, // icons on each page: iconCounts[0] is page 1
})
const page = defineModel('page', { type: Number, required: true })

const groups = [
  { id: 'safety', label: 'Safety icons' },
  { id: 'home', label: 'Home and site' },
]
const countText = (n) => (n === 0 ? 'No icons yet' : n === 1 ? '1 icon' : `${n} icons`)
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
        aria-pressed="false"
      >
        <IconTile :type="type" />
        <span>{{ ICON_TYPES[type].label }}</span>
        <AppIcon class="grip" name="grip" :size="14" />
      </button>
      <p v-if="group.id === 'home'" class="hint">
        Drag onto the plan, or click one and then click the plan.
      </p>
    </section>

    <section class="group" aria-labelledby="g-pages">
      <h2 id="g-pages" class="group-label">Pages</h2>
      <button
        v-for="n in pageCount"
        :key="n"
        type="button"
        class="page-row"
        :aria-current="n === page ? 'page' : undefined"
        @click="page = n"
      >
        <span class="thumb" aria-hidden="true"></span>
        <span>
          <strong>Page {{ n }}</strong>
          <small class="num">{{ countText(iconCounts[n - 1] ?? 0) }}</small>
        </span>
      </button>
    </section>
  </aside>
</template>

<style scoped>
/* until the page thumbnails are drawn (next task), the frame keeps their place */
span.thumb {
  width: 64px;
  height: 46px;
}
</style>
