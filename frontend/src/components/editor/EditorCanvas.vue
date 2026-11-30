<script setup>
import { computed, nextTick, onBeforeUnmount, onMounted, ref, useTemplateRef, watch } from 'vue'
import AppIcon from '@/components/AppIcon.vue'
import PdfPage from './PdfPage.vue'
import IconLayer from './IconLayer.vue'
import PageRulers from './PageRulers.vue'
import { pageSize } from '@/pdf/pdf'
import {
  ZOOM_MAX,
  ZOOM_MIN,
  clampZoom,
  fitWidth,
  scrollToKeep,
  stepZoom,
  wheelZoom,
} from '@/pdf/view-maths'

// The centre: the grey well holding the plan page, with two floating controls at its foot:
// the readout (what's selected, or how many icons this page has) and the page and zoom bar.
// Zoom is a percentage of the "fit" size: at 100% the whole page fits the well, whatever the window.
// Ctrl+scroll zooms around the pointer; Space+drag (or a middle-button drag) moves around the page.
const {
  pdf,
  pdfError = '',
  pageCount,
  icons,
  mark = null,
} = defineProps({
  pdf: Object, // the PDF.js document, or null while it opens
  pdfError: String,
  pageCount: { type: Number, required: true },
  icons: { type: Array, required: true }, // the icons on this page
  mark: Object, // { x, y } percent to mark on the rulers: the selected icon, or null
})
const page = defineModel('page', { type: Number, required: true })
const zoom = defineModel('zoom', { type: Number, required: true })
const emit = defineEmits(['retry'])

const well = useTemplateRef('well')
const stage = useTemplateRef('stage')
const pageBox = useTemplateRef('pageBox')

// ---- the size of the page on screen ----
const space = ref(null) // { width, height } the stage has for the page, in CSS pixels
const dims = ref(null) // the page's own size (PDF units), as displayed
const drawn = ref(false)

function measure() {
  const el = well.value
  if (!el || !stage.value) return
  const pad = getComputedStyle(stage.value)
  const across = parseFloat(pad.paddingLeft) + parseFloat(pad.paddingRight)
  const down = parseFloat(pad.paddingTop) + parseFloat(pad.paddingBottom)
  // On a phone the well grows with its content (overflow: visible), so only its width can limit
  // the page; using its height there would shrink the page, then the well, then the page again.
  const growsWithContent = getComputedStyle(el).overflowY === 'visible'
  space.value = {
    width: el.clientWidth - across,
    height: growsWithContent ? Infinity : el.clientHeight - down,
  }
}

watch(
  () => [pdf, page.value],
  async ([doc, number]) => {
    drawn.value = false
    if (!doc) return
    const size = pageSize(await doc.getPage(number))
    if (doc === pdf && number === page.value) dims.value = size
    if (well.value) well.value.scrollLeft = well.value.scrollTop = 0 // a new page starts at its top
  },
  { immediate: true },
)

const shownWidth = computed(() => {
  if (!space.value || !dims.value) return 0
  const fit = fitWidth({
    spaceWidth: space.value.width,
    spaceHeight: space.value.height,
    pageWidth: dims.value.width,
    pageHeight: dims.value.height,
  })
  return Math.round((fit * zoom.value) / 100)
})
// the same rounding PdfPage uses for the canvas, so the icon layer covers the page exactly
const shownHeight = computed(() =>
  dims.value ? Math.round((shownWidth.value * dims.value.height) / dims.value.width) : 0,
)

let observer = null
onMounted(() => {
  measure()
  if (typeof ResizeObserver !== 'undefined') {
    observer = new ResizeObserver(measure)
    observer.observe(well.value)
  }
  window.addEventListener('keydown', onKeydown)
  window.addEventListener('keyup', onKeyup)
})
onBeforeUnmount(() => {
  observer?.disconnect()
  window.removeEventListener('keydown', onKeydown)
  window.removeEventListener('keyup', onKeyup)
})

// ---- zoom ----
// Changes the zoom, then scrolls so the point under `anchor` (the pointer, or the middle of the
// well) stays where it was. Without this, zooming in would push the spot you're looking at away.
async function zoomTo(value, anchor) {
  const next = clampZoom(value)
  if (next === zoom.value) return
  const box = pageBox.value
  const view = well.value?.getBoundingClientRect()
  const at = anchor ?? (view && { x: view.left + view.width / 2, y: view.top + view.height / 2 })
  const before = box?.getBoundingClientRect()
  zoom.value = next
  if (!box || !at || !before?.width) return
  await nextTick()
  const scroll = scrollToKeep(at, before, box.getBoundingClientRect())
  well.value.scrollLeft += scroll.left
  well.value.scrollTop += scroll.top
}

function onWheel(event) {
  if (!event.ctrlKey && !event.metaKey) return // a plain scroll moves around the page as usual
  event.preventDefault() // otherwise the browser zooms the whole screen
  zoomTo(wheelZoom(zoom.value, event.deltaY), { x: event.clientX, y: event.clientY })
}

// ---- Space+drag to move around ----
const hovering = ref(false)
const spaceHeld = ref(false)
const panning = ref(null) // where the drag started: pointer position and scroll

const typingIn = (target) => target?.closest?.('input, textarea, select, [contenteditable]')

function onKeydown(event) {
  if (event.code !== 'Space' || !hovering.value || typingIn(event.target)) return
  event.preventDefault() // otherwise Space scrolls the screen or presses the focused button
  spaceHeld.value = true
}
function onKeyup(event) {
  if (event.code !== 'Space' || !spaceHeld.value) return
  event.preventDefault()
  spaceHeld.value = false
  panning.value = null
}

function onPointerdown(event) {
  if (!spaceHeld.value && event.button !== 1) return
  event.preventDefault()
  panning.value = {
    x: event.clientX,
    y: event.clientY,
    left: well.value.scrollLeft,
    top: well.value.scrollTop,
  }
  well.value.setPointerCapture?.(event.pointerId)
}
function onPointermove(event) {
  if (!panning.value) return
  well.value.scrollLeft = panning.value.left - (event.clientX - panning.value.x)
  well.value.scrollTop = panning.value.top - (event.clientY - panning.value.y)
}
function onPointerup() {
  panning.value = null
}
</script>

<template>
  <main
    ref="well"
    class="canvas"
    :class="{ pan: spaceHeld, panning: !!panning }"
    :aria-label="`Page ${page} of ${pageCount}`"
    :aria-busy="!drawn && !pdfError"
    @wheel="onWheel"
    @pointerenter="hovering = true"
    @pointerleave="hovering = false"
    @pointerdown="onPointerdown"
    @pointermove="onPointermove"
    @pointerup="onPointerup"
    @pointercancel="onPointerup"
  >
    <div ref="stage" class="stage">
      <div v-if="pdfError" class="state" role="alert">
        <h2>This page can’t be shown</h2>
        <p>{{ pdfError }}</p>
        <div class="actions">
          <button type="button" class="btn btn-secondary" @click="emit('retry')">Try again</button>
        </div>
      </div>
      <div
        v-else-if="pdf && shownWidth"
        ref="pageBox"
        class="page"
        :style="{ width: `${shownWidth}px`, maxWidth: 'none' }"
      >
        <PageRulers :mark="mark" />
        <PdfPage
          :pdf="pdf"
          :page-number="page"
          :width="shownWidth"
          :delay="120"
          role="img"
          :aria-label="`Page ${page} of the plan`"
          @drawn="drawn = true"
        />
        <IconLayer :width="shownWidth" :height="shownHeight" :icons="icons" />
      </div>
      <div v-else class="page-loading" role="status">
        Opening page {{ page }} of {{ pageCount }}…
      </div>
    </div>

    <div class="overlay readout" role="status" aria-live="polite">
      <span v-if="icons.length" class="idle num">
        {{ icons.length === 1 ? '1 icon' : `${icons.length} icons` }} on this page · click one to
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
        :disabled="zoom <= ZOOM_MIN"
        @click="zoomTo(stepZoom(zoom, -1))"
      >
        <AppIcon name="minus" :size="16" />
      </button>
      <output class="num" aria-label="Zoom level">{{ zoom }}%</output>
      <button
        type="button"
        class="iconbtn iconbtn-sm"
        aria-label="Zoom in"
        :disabled="zoom >= ZOOM_MAX"
        @click="zoomTo(stepZoom(zoom, 1))"
      >
        <AppIcon name="plus" :size="16" />
      </button>
      <button
        type="button"
        class="iconbtn iconbtn-sm"
        aria-label="Fit page to screen"
        title="Fit page"
        @click="zoomTo(100)"
      >
        <AppIcon name="fit" :size="16" />
      </button>
    </div>
  </main>
</template>

<style scoped>
/* Zoomed past the well, the page must be scrollable to every edge. Centring with flexbox alone
   would push its left edge out of reach, so the stage grows to the page and centres only within it. */
.stage {
  width: max-content;
  min-width: 100%;
}
.canvas.pan,
.canvas.pan .page {
  cursor: grab;
}
.canvas.panning,
.canvas.panning .page {
  cursor: grabbing;
}
</style>
