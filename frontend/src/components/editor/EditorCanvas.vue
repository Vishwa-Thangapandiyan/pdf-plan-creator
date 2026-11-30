<script setup>
import AppIcon from '@/components/AppIcon.vue'

// The centre: the grey well that holds the plan page, with two floating controls at its foot:
// the readout (what's selected, or how many icons this page has) and the page and zoom bar.
// Zoom is a percentage of the "fit" size, so 100% always means the whole page fits the well.
// The PDF page itself is drawn here in the next task (PDF.js); until then the well shows its frame.
const { pageCount, iconsOnPage } = defineProps({
  pageCount: { type: Number, required: true },
  iconsOnPage: { type: Number, required: true },
})
const page = defineModel('page', { type: Number, required: true })
const zoom = defineModel('zoom', { type: Number, required: true })

const ZOOM_STEPS = [25, 50, 75, 100, 125, 150, 200, 300, 400]
function zoomIn() {
  zoom.value = ZOOM_STEPS.find((step) => step > zoom.value) ?? zoom.value
}
function zoomOut() {
  zoom.value = ZOOM_STEPS.findLast((step) => step < zoom.value) ?? zoom.value
}
</script>

<template>
  <main class="canvas" :aria-label="`Page ${page} of ${pageCount}`">
    <div class="stage">
      <div class="page-loading" role="status">Page {{ page }} of {{ pageCount }}</div>
    </div>

    <div class="overlay readout" role="status" aria-live="polite">
      <span v-if="iconsOnPage" class="idle num">
        {{ iconsOnPage === 1 ? '1 icon' : `${iconsOnPage} icons` }} on this page · click one to
        select it
      </span>
      <span v-else class="idle">No icons on this page yet · choose an icon type on the left</span>
    </div>

    <div class="overlay navzoom">
      <button
        type="button"
        class="iconbtn iconbtn-sm"
        aria-label="Previous page"
        :disabled="page <= 1"
        @click="page--"
      >
        <AppIcon name="left" :size="16" />
      </button>
      <span class="pg num"><span class="pg-label">Page </span>{{ page }} of {{ pageCount }}</span>
      <button
        type="button"
        class="iconbtn iconbtn-sm"
        aria-label="Next page"
        :disabled="page >= pageCount"
        @click="page++"
      >
        <AppIcon name="right" :size="16" />
      </button>
      <span class="divider" style="margin: 0 2px" aria-hidden="true"></span>
      <button
        type="button"
        class="iconbtn iconbtn-sm"
        aria-label="Zoom out"
        :disabled="zoom <= ZOOM_STEPS[0]"
        @click="zoomOut"
      >
        <AppIcon name="minus" :size="16" />
      </button>
      <output class="num" aria-label="Zoom level">{{ zoom }}%</output>
      <button
        type="button"
        class="iconbtn iconbtn-sm"
        aria-label="Zoom in"
        :disabled="zoom >= ZOOM_STEPS.at(-1)"
        @click="zoomIn"
      >
        <AppIcon name="plus" :size="16" />
      </button>
      <button
        type="button"
        class="iconbtn iconbtn-sm"
        aria-label="Fit page to screen"
        title="Fit page"
        @click="zoom = 100"
      >
        <AppIcon name="fit" :size="16" />
      </button>
    </div>
  </main>
</template>
