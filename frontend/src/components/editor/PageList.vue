<script setup>
import PdfPage from './PdfPage.vue'
import { count } from '@/format'

// The plan's pages, each drawn small with its icon count, and the agent's suggestions waiting
// there (so one on another page isn't missed); click one to show it. In the editor it
// sits under the icon types; in the viewer, above the icon schedule in the side panel.
const { pdf, pageCount, iconCounts, suggestedCounts } = defineProps({
  pdf: Object, // the PDF.js document, or null while it opens
  pageCount: { type: Number, required: true },
  iconCounts: { type: Array, required: true }, // icons on each page: iconCounts[0] is page 1
  suggestedCounts: { type: Array, default: () => [] }, // suggestions waiting on each page
})
const page = defineModel('page', { type: Number, required: true })
</script>

<template>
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
      <span class="thumb" aria-hidden="true">
        <PdfPage v-if="pdf" :pdf="pdf" :page-number="n" :width="62" />
      </span>
      <span>
        <strong>Page {{ n }}</strong>
        <small class="num">{{ count(iconCounts[n - 1] ?? 0, 'icon') }}</small>
        <small v-if="suggestedCounts[n - 1]" class="num waiting">
          {{ count(suggestedCounts[n - 1], 'suggestion') }}
        </small>
      </span>
    </button>
  </section>
</template>

<style scoped>
.waiting {
  color: var(--ink-blue); /* the colour suggestions are drawn in on the plan */
}
/* a page drawn 62px wide inside the 64×46 frame (1px edge each side); a tall page shows its top */
span.thumb {
  width: 64px;
  height: 46px;
  overflow: hidden;
}
</style>
