<script setup>
import { computed, nextTick, onBeforeUnmount, onMounted, ref, useTemplateRef, watch } from 'vue'
import AppIcon from '@/components/AppIcon.vue'
import PdfPage from './PdfPage.vue'
import IconLayer from './IconLayer.vue'
import PageRulers from './PageRulers.vue'
import { pageSize } from '@/pdf/pdf'
import { ICON_TYPES } from '@/icon-types'
import { isTyping } from '@/editor/shortcuts'
import { count } from '@/format'
import { roomNear } from '@/editor/page-text'
import { pdfErrorText } from '@/pdf/pdf'
import {
  ZOOM_MAX,
  ZOOM_MIN,
  clampZoom,
  fitWidth,
  pinchZoom,
  rulerPin,
  scrollToKeep,
  stepZoom,
  toPercent,
  wheelZoom,
} from '@/pdf/view-maths'

// The centre: the grey well holding the plan page, with two floating controls at its foot:
// the readout (what's selected, or how many icons this page has) and the page and zoom bar.
// The well itself stays still and an inner scroller moves the page, so the floating controls
// stay in view however far the page is zoomed or moved.
// Zoom is a percentage of the "fit" size: at 100% the whole page fits the well, whatever the window.
// Ctrl+scroll zooms around the pointer; Space+drag (or a middle-button drag) moves around the page.
// A phone shows the whole page with no zoom; tapping it opens the full-screen view (below).
const {
  pdf,
  pdfError = '',
  pageCount,
  icons,
  editable = true,
  viewing = false,
  compact = false,
  linked = null,
  rooms = [],
} = defineProps({
  pdf: Object, // the PDF.js document, or null while it opens
  pdfError: String,
  pageCount: { type: Number, required: true },
  icons: { type: Array, required: true }, // the icons on this page
  editable: { type: Boolean, default: true }, // false below 768px, and in the viewer
  viewing: Boolean, // the viewer: a saved plan to look at, with no editing hints
  compact: Boolean, // a phone: smaller icons
  linked: String, // a suggestion pointed at in the Agent tab
  rooms: Array, // this page's room labels, to name the room near the selected icon
})
const page = defineModel('page', { type: Number, required: true })
const zoom = defineModel('zoom', { type: Number, required: true })
const selected = defineModel('selected', { type: String, default: null }) // an icon's key
const armed = defineModel('armed', { type: String, default: null }) // the icon type a click places
const emit = defineEmits(['retry', 'place', 'move', 'remove', 'accept', 'reject'])

// ---- the selected icon, and what the rulers mark ----
const chosen = computed(() => icons.find((icon) => icon.key === selected.value) ?? null)
const point = ref(null) // { x, y } percent: the pointer while placing, or an icon being dragged
const mark = computed(
  () =>
    point.value ??
    (chosen.value && { x: chosen.value.position_x, y: chosen.value.position_y }) ??
    null,
)
// The room near the selected icon, following it while it's dragged ("near KITCHEN"). A
// suggestion names its own room, the one the agent chose.
const near = computed(() =>
  chosen.value && !chosen.value.suggested ? roomNear(rooms, mark.value.x, mark.value.y) : null,
)
const label = (type) => ICON_TYPES[type]?.label ?? type
// the agent's suggestions are counted apart: they aren't on the plan until accepted
const waiting = computed(() => icons.filter((icon) => icon.suggested).length)
const placed = computed(() => icons.length - waiting.value)
// in a sentence: "a fire extinguisher", but "a TV"
const inSentence = (text) => (text === text.toUpperCase() ? text : text.toLowerCase())
const fmt = (n) => n.toFixed(2)

const well = useTemplateRef('well') // the scroller: the part that moves when zoomed in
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

// A page that can't be drawn (a damaged page in an otherwise good PDF) says so, with Try again.
const pageError = ref('')
const attempt = ref(0) // Try again bumps this, which draws the page afresh

watch(
  () => [pdf, page.value, attempt.value],
  async ([doc, number]) => {
    drawn.value = false
    pageError.value = ''
    if (!doc) return
    try {
      const size = pageSize(await doc.getPage(number))
      if (doc === pdf && number === page.value) dims.value = size
    } catch (err) {
      if (doc === pdf && number === page.value) pageError.value = pdfErrorText(err)
    }
    if (well.value) well.value.scrollLeft = well.value.scrollTop = 0 // a new page starts at its top
  },
  { immediate: true },
)
function onPageFailed(err) {
  pageError.value = pdfErrorText(err)
}
function retry() {
  if (pdfError)
    emit('retry') // the whole PDF didn't open: open it again
  else attempt.value++
}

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
  window.addEventListener('blur', letGo)
})
onBeforeUnmount(() => {
  if (full.value) lockScroll(false)
  observer?.disconnect()
  window.removeEventListener('keydown', onKeydown)
  window.removeEventListener('keyup', onKeyup)
  window.removeEventListener('blur', letGo)
})

// ---- the rulers stay in view ----
// Scrolled across a zoomed page, its top and left edges (where the rulers sit) leave the screen.
// After every scroll or change of size the rulers are slid back to the edges of the plan area,
// once per frame however many scroll events arrive.
const pin = ref({ down: 0, across: 0 })
let pinFrame = 0
function pinRulers() {
  if (pinFrame) return
  pinFrame = requestAnimationFrame(() => {
    pinFrame = 0
    const view = well.value?.getBoundingClientRect()
    const box = pageBox.value?.getBoundingClientRect()
    if (!view || !box?.width) return
    const next = rulerPin(view, box)
    if (next.down !== pin.value.down || next.across !== pin.value.across) pin.value = next
  })
}
watch([shownWidth, shownHeight], () => nextTick(pinRulers))
onBeforeUnmount(() => cancelAnimationFrame(pinFrame))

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

/** The point at the centre of the view, in percent of the page (kept on the page). */
function viewCentre() {
  const view = well.value?.getBoundingClientRect()
  const box = pageBox.value?.getBoundingClientRect()
  if (!view || !box?.width) return null
  return toPercent(
    { x: view.left + view.width / 2 - box.left, y: view.top + view.height / 2 - box.top },
    box,
  )
}

// The editor's keyboard shortcuts (EditorView.vue) zoom and place through these.
defineExpose({
  zoomIn: () => zoomTo(stepZoom(zoom.value, 1)),
  zoomOut: () => zoomTo(stepZoom(zoom.value, -1)),
  fit: () => zoomTo(100),
  viewCentre,
})

function onWheel(event) {
  if (!event.ctrlKey && !event.metaKey) return // a plain scroll moves around the page as usual
  event.preventDefault() // otherwise the browser zooms the whole screen
  zoomTo(wheelZoom(zoom.value, event.deltaY), { x: event.clientX, y: event.clientY })
}

// ---- Space+drag to move around ----
const hovering = ref(false)
const spaceHeld = ref(false)
const panning = ref(null) // where the drag started: pointer position and scroll

let movedWhilePanning = false

function onKeydown(event) {
  if (full.value && event.key === 'Escape') return closeFull()
  if (isTyping(event.target)) return
  if (event.code !== 'Space' || !hovering.value) return
  event.preventDefault() // otherwise Space scrolls the screen or presses the focused button
  spaceHeld.value = true
}
function onKeyup(event) {
  if (event.code !== 'Space' || !spaceHeld.value) return
  event.preventDefault()
  spaceHeld.value = false // a drag under way carries on until the mouse button comes up
}
// Switching windows mid-pan never sends the key-up, so let go of everything then.
function letGo() {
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
  movedWhilePanning = false
  well.value.setPointerCapture?.(event.pointerId)
}
function onPointermove(event) {
  if (!panning.value) return
  movedWhilePanning = true
  well.value.scrollLeft = panning.value.left - (event.clientX - panning.value.x)
  well.value.scrollTop = panning.value.top - (event.clientY - panning.value.y)
}
function onPointerup() {
  panning.value = null
}
// The click that ends a pan is not a click on the plan: it mustn't place or select anything.
function onClickCapture(event) {
  if (!movedWhilePanning) return
  movedWhilePanning = false
  event.stopPropagation()
}

// ---- a phone's full-screen view ----
// On a phone the page fits the screen's width, too small to read the room names. Tapping it opens
// the page full screen, zoomed in on the spot that was tapped. One finger moves around (the
// browser scrolls), two fingers pinch to zoom, and Close (or Esc) goes back to the whole page.
// Only the view changes: icons are stored in percent of the page, so they stay on their spots.
const FULL_ZOOM = 300
const phoneNote = computed(
  () =>
    (viewing ? '' : 'View only on a phone. To edit, open this plan on a tablet or computer. ') +
    'Tap the plan to zoom in.',
)
const full = ref(false)
const closeButton = useTemplateRef('closeButton')

// While the view is open, the screen behind it mustn't scroll.
function lockScroll(on) {
  document.documentElement.style.overflow = on ? 'hidden' : ''
}

async function openFull(event) {
  if (!compact || full.value || !pageBox.value) return
  // the tapped spot, in percent of the page (a keyboard "click" has no spot: use the middle)
  const box = pageBox.value.getBoundingClientRect()
  const spot = event.detail
    ? toPercent({ x: event.clientX - box.left, y: event.clientY - box.top }, box)
    : { x: 50, y: 50 }
  full.value = true
  lockScroll(true)
  await nextTick()
  measure() // the screen is now the space the page fits
  zoom.value = FULL_ZOOM
  await nextTick()
  centreOn(spot)
  closeButton.value?.focus()
}

function closeFull() {
  full.value = false
  pinch = null
  lockScroll(false)
  zoom.value = 100 // back to the whole page
  nextTick(measure)
}

// Scrolls so the spot (percent of the page) is in the middle of the screen.
function centreOn(spot) {
  const view = well.value?.getBoundingClientRect()
  const box = pageBox.value?.getBoundingClientRect()
  if (!view || !box?.width) return
  well.value.scrollLeft += box.left + (spot.x / 100) * box.width - (view.left + view.width / 2)
  well.value.scrollTop += box.top + (spot.y / 100) * box.height - (view.top + view.height / 2)
}

// Turning the phone sideways past 767px leaves the phone layout, so the view closes.
watch(
  () => compact,
  (phone) => {
    if (!phone && full.value) closeFull()
  },
)

// ---- pinch to zoom, in the full-screen view ----
// The browser's own pinch would zoom the whole screen, controls and all, so the view turns it
// off (touch-action in the CSS) and zooms the page instead, around the point between the fingers.
let pinch = null // { spread, zoom } when the second finger touched down
const spreadOf = ([a, b]) => Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY)
const middleOf = ([a, b]) => ({ x: (a.clientX + b.clientX) / 2, y: (a.clientY + b.clientY) / 2 })

function onTouchstart(event) {
  if (!full.value || event.touches.length !== 2) return
  pinch = { spread: spreadOf(event.touches), zoom: zoom.value }
}
function onTouchmove(event) {
  if (!pinch || event.touches.length !== 2) return
  event.preventDefault() // the fingers zoom the page; they don't scroll it
  pinchTo(pinchZoom(pinch.zoom, pinch.spread, spreadOf(event.touches)), middleOf(event.touches))
}
function onTouchend(event) {
  if (event.touches.length < 2) pinch = null
}

// A pinch sends many moves per frame. Each zoom must be drawn before the next is measured, or the
// scroll that keeps the spot under the fingers would be counted twice; so moves that arrive while
// one is being drawn are folded into the latest.
let latest = null
let zooming = false
async function pinchTo(value, at) {
  latest = { value, at }
  if (zooming) return
  zooming = true
  while (latest) {
    const next = latest
    latest = null
    await zoomTo(next.value, next.at)
  }
  zooming = false
}
</script>

<template>
  <main
    class="canvas"
    :class="{ pan: spaceHeld, panning: !!panning, placing: !!armed, full }"
    :aria-label="`Page ${page} of ${pageCount}`"
    :aria-busy="!drawn && !pdfError && !pageError"
    @wheel="onWheel"
    @pointerenter="hovering = true"
    @pointerleave="hovering = false"
    @pointerdown="onPointerdown"
    @pointermove="onPointermove"
    @pointerup="onPointerup"
    @pointercancel="onPointerup"
    @click.capture="onClickCapture"
  >
    <div
      ref="well"
      class="scroller"
      @scroll="pinRulers"
      @touchstart="onTouchstart"
      @touchmove="onTouchmove"
      @touchend="onTouchend"
      @touchcancel="onTouchend"
    >
      <div ref="stage" class="stage">
        <template v-if="!pdfError && !pageError && !editable && !full">
          <RouterLink class="btn btn-secondary btn-sm phone-back" to="/">
            <AppIcon name="left" :size="16" />Back to plans
          </RouterLink>
          <div v-if="pageCount > 1" class="phone-pages" role="group" aria-label="Pages">
            <button
              v-for="n in pageCount"
              :key="n"
              type="button"
              class="btn btn-secondary btn-sm"
              :aria-current="n === page ? 'page' : undefined"
              @click="page = n"
            >
              Page {{ n }}
            </button>
          </div>
          <p class="phone-note">{{ phoneNote }}</p>
        </template>
        <div v-if="pdfError || pageError" class="state" role="alert">
          <h2>This page can’t be shown</h2>
          <p>{{ pdfError || pageError }}</p>
          <div class="actions">
            <button type="button" class="btn btn-secondary" @click="retry">Try again</button>
          </div>
        </div>
        <div
          v-else-if="pdf && shownWidth"
          ref="pageBox"
          class="page"
          :style="{ width: `${shownWidth}px`, maxWidth: 'none' }"
          @click="openFull"
        >
          <PageRulers :mark="mark" :pin="pin" />
          <PdfPage
            :key="attempt"
            :pdf="pdf"
            :page-number="page"
            :width="shownWidth"
            :delay="120"
            role="img"
            :aria-label="`Page ${page} of the plan`"
            @drawn="drawn = true"
            @failed="onPageFailed"
          />
          <IconLayer
            :width="shownWidth"
            :height="shownHeight"
            :icons="icons"
            :selected="selected"
            :linked="linked"
            :armed="armed"
            :editable="editable"
            :compact="compact && !full"
            :locked="spaceHeld || !!panning"
            @select="selected = $event"
            @place="emit('place', $event)"
            @move="(key, at) => emit('move', key, at)"
            @point="point = $event"
          />
        </div>
        <div v-else class="page-loading" role="status">
          Opening page {{ page }} of {{ pageCount }}…
        </div>
      </div>
    </div>

    <div v-if="armed" class="overlay placing-hint edit-only" role="status">
      <span>
        Click the plan to place a <strong>{{ inSentence(label(armed)) }}</strong
        >. It stays armed for the next one.
      </span>
      <button type="button" class="btn btn-quiet btn-sm" @click="armed = null">
        Stop <span class="kbd on-dark">Esc</span>
      </button>
    </div>

    <div v-show="!armed" class="overlay readout" role="status" aria-live="polite">
      <template v-if="chosen?.suggested">
        <span class="id">
          <span class="what">{{ label(chosen.icon_type) }} <span class="tag">Suggested</span></span>
          <small>{{ chosen.room }}</small>
        </span>
        <span class="xy2 num" title="Position as a percentage of the page, from the top-left">
          <span>{{ fmt(mark.x) }}% across</span><span>{{ fmt(mark.y) }}% down</span>
        </span>
        <button
          type="button"
          class="iconbtn iconbtn-sm edit-only"
          :aria-label="`Accept ${label(chosen.icon_type)}`"
          aria-keyshortcuts="A"
          title="Accept · A"
          @click="emit('accept', chosen.key)"
        >
          <AppIcon name="check" />
        </button>
        <button
          type="button"
          class="iconbtn iconbtn-sm edit-only"
          :aria-label="`Reject ${label(chosen.icon_type)}`"
          aria-keyshortcuts="R"
          title="Reject · R"
          @click="emit('reject', chosen.key)"
        >
          <AppIcon name="close" />
        </button>
      </template>
      <template v-else-if="chosen">
        <span v-if="near" class="id">
          <span class="what">{{ label(chosen.icon_type) }}</span>
          <small class="where">near {{ near }}</small>
        </span>
        <span v-else class="what">{{ label(chosen.icon_type) }}</span>
        <span class="xy num" title="Position as a percentage of the page, from the top-left">
          {{ fmt(mark.x) }}% across · {{ fmt(mark.y) }}% down
        </span>
        <button
          type="button"
          class="iconbtn iconbtn-sm edit-only"
          :aria-label="`Delete ${label(chosen.icon_type)}`"
          aria-keyshortcuts="Delete"
          title="Delete · Del"
          @click="emit('remove', chosen.key)"
        >
          <AppIcon name="trash" />
        </button>
      </template>
      <span v-else-if="waiting" class="idle num">
        {{ placed ? `${count(placed, 'icon')} on this page` : 'No icons on this page yet' }} ·
        {{ count(waiting, 'suggestion') }} to review
      </span>
      <span v-else-if="icons.length" class="idle num">
        {{ count(icons.length, 'icon') }} on this page<template v-if="editable">
          · click one to select it</template
        >
      </span>
      <span v-else-if="editable" class="idle">
        No icons on this page yet · choose an icon type on the left
      </span>
      <span v-else class="idle">No icons on this page</span>
    </div>

    <div v-if="full" class="overlay full-close">
      <button ref="closeButton" type="button" class="btn btn-quiet btn-sm" @click="closeFull">
        <AppIcon name="close" :size="16" />Close
      </button>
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
      <span class="divider tight" aria-hidden="true"></span>
      <button
        type="button"
        class="iconbtn iconbtn-sm"
        aria-label="Zoom out"
        aria-keyshortcuts="Control+-"
        title="Zoom out · Ctrl+-"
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
        aria-keyshortcuts="Control+="
        title="Zoom in · Ctrl+="
        :disabled="zoom >= ZOOM_MAX"
        @click="zoomTo(stepZoom(zoom, 1))"
      >
        <AppIcon name="plus" :size="16" />
      </button>
      <button
        type="button"
        class="iconbtn iconbtn-sm"
        aria-label="Fit page to screen"
        aria-keyshortcuts="Shift+1"
        title="Fit page · Shift+1"
        @click="zoomTo(100)"
      >
        <AppIcon name="fit" :size="16" />
      </button>
    </div>
  </main>
</template>

<style scoped>
/* The well stays still and holds the floating controls; the scroller inside it moves the page. */
.canvas {
  overflow: hidden;
  display: flex;
  flex-direction: column;
}
.scroller {
  flex: 1 1 auto;
  min-height: 0;
  overflow: auto;
}
.phone-back {
  align-self: flex-start; /* as the prototype: the button keeps its own width */
}
.divider.tight {
  margin: 0 2px;
}
/* the Esc hint on the dark placing bar (the prototype's colour, a step lighter than --faint) */
.kbd.on-dark {
  color: #c9cbce;
}
/* Zoomed past the well, the page must be scrollable to every edge. Centring with flexbox alone
   would push its left edge out of reach, so the stage grows to the page and centres only within it. */
.stage {
  width: max-content;
  min-width: 100%;
}
/* a phone doesn't zoom, and its note must wrap to the screen */
@media (max-width: 767px) {
  .stage {
    width: auto;
  }
  .canvas,
  .scroller {
    overflow: visible; /* a phone's page grows with its content and the screen scrolls */
  }
  .canvas:not(.full) .page {
    cursor: zoom-in; /* tapping it opens the full-screen view */
  }
}
/* a phone's full-screen view: the canvas covers the screen and scrolls again, like the desktop's */
.canvas.full {
  position: fixed;
  inset: 0;
  z-index: var(--z-dialog);
  border-radius: 0;
  overflow: hidden;
}
.canvas.full .scroller {
  overflow: auto;
  overscroll-behavior: contain;
  touch-action: pan-x pan-y; /* one finger scrolls; a pinch is ours (onTouchmove) */
}
.canvas.full .stage {
  width: max-content;
  min-width: 100%;
  align-items: center;
  justify-content: center;
  padding: 64px var(--s-4) 72px;
}
.canvas.full .navzoom {
  display: flex !important;
}
.full-close {
  top: var(--s-3);
  right: var(--s-3);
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
