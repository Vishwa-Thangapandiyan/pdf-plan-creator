<script setup>
import { computed, onMounted, shallowRef, watch, watchEffect } from 'vue'
// Konva's core plus only the shapes used, rather than the whole library
import {
  Circle as VCircle,
  Group as VGroup,
  Image as VImage,
  Layer as VLayer,
  Rect as VRect,
  Stage as VStage,
} from 'vue-konva/core'
import 'konva/lib/shapes/Image'
import 'konva/lib/shapes/Circle'
import 'konva/lib/shapes/Rect'
import { ICON_DRAG_TYPE, ICON_TYPES } from '@/icon-types'
import { GLYPH, TILE, loadGlyphs, loadOwnGlyph } from '@/editor/glyphs'
import { toPercent, toPixels } from '@/pdf/view-maths'
import { snap } from '@/editor/snap'

// The icons on one page, drawn by Konva on a transparent canvas laid exactly over the PDF page.
// The stage is the same size as the drawn page, so the coordinate rule is one multiplication:
// pixel = percent ÷ 100 × the page's size on screen (toPixels), and back again (toPercent) when
// an icon is placed or moved. Icons keep one size on screen at every zoom, like map pins.
//
// Suggested icons (from the agent, not accepted yet) sit in a dashed box, which turns solid when
// the icon is selected or its row in the Agent tab is pointed at (`linked`).
//
// What you can do here: click an icon to select it, drag it to move it (it snaps into line with
// other icons, with a guide; Ctrl/⌘ turns that off), click the empty page to let go of it. With an icon type armed (chosen in the palette), a ghost follows the pointer and
// a click places it. An icon type dragged from the palette is placed where it's dropped.
const {
  width,
  height,
  icons,
  selected = null,
  linked = null,
  armed = null,
  editable = true,
  compact = false,
  locked = false,
} = defineProps({
  width: { type: Number, required: true }, // the page as drawn, CSS pixels
  height: { type: Number, required: true },
  icons: { type: Array, required: true }, // this page's icons: { key, icon_type, position_x, … }
  selected: String, // the selected icon's key
  linked: String, // a suggestion's key whose row in the Agent tab is pointed at
  armed: String, // the icon type a click places, or null
  editable: { type: Boolean, default: true }, // false: view only (phones, the viewer)
  compact: Boolean, // smaller icons, for a phone's small page (18px tiles, as the prototype)
  locked: Boolean, // true while Space is held to move around the page: icons stay put
})
const emit = defineEmits(['select', 'place', 'move', 'point'])

const builtIn = shallowRef(null) // { [icon_type]: <img> } for the 22, once loaded
onMounted(
  () =>
    loadGlyphs()
      .then((images) => (builtIn.value = images))
      .catch(() => {}), // without the pictures, each icon is drawn as a plain dot (below)
)
// Your own icon types (#29) are built as they appear in the list: when the plan opens, or when
// the agent makes one. Keyed by their letters, so two with the same letters share a picture.
const own = shallowRef({}) // { [short]: <img> }
watchEffect(() => {
  for (const { kind, short } of Object.values(ICON_TYPES)) {
    if (kind !== 'custom' || own.value[short]) continue
    loadOwnGlyph(short)
      .then((image) => (own.value = { ...own.value, [short]: image }))
      .catch(() => {}) // drawn as a dot, as above
  }
})
const glyphs = computed(() => {
  const images = { ...builtIn.value }
  for (const [type, { kind, short }] of Object.entries(ICON_TYPES)) {
    if (kind === 'custom' && own.value[short]) images[type] = own.value[short]
  }
  return images
})

const size = (type) => {
  const ink = ICON_TYPES[type]?.kind === 'ink'
  if (compact) return ink ? 20 : 18
  return ink ? GLYPH : TILE
}
const interactive = computed(() => editable && !armed && !locked)

// While an icon is dragged: kept on the page, and snapped into line with the page's other icons.
const guides = shallowRef(null) // { x, y } percent of the lines snapped to (either may be null)
function dragBound(key, pos, event) {
  const onPage = {
    x: Math.min(width, Math.max(0, pos.x)),
    y: Math.min(height, Math.max(0, pos.y)),
  }
  if (event?.ctrlKey || event?.metaKey) {
    guides.value = null
    return onPage
  }
  const others = icons
    .filter((icon) => icon.key !== key)
    .map((icon) => toPixels({ x: icon.position_x, y: icon.position_y }, { width, height }))
  const snapped = snap(onPage, others)
  guides.value =
    snapped.guideX === null && snapped.guideY === null
      ? null
      : {
          x: snapped.guideX === null ? null : (snapped.guideX / width) * 100,
          y: snapped.guideY === null ? null : (snapped.guideY / height) * 100,
        }
  return { x: snapped.x, y: snapped.y }
}

const shapes = computed(() =>
  icons.map((icon) => {
    const at = toPixels({ x: icon.position_x, y: icon.position_y }, { width, height })
    const s = size(icon.icon_type)
    const image = glyphs.value?.[icon.icon_type]
    return {
      key: icon.key,
      group: {
        ...at,
        draggable: interactive.value,
        listening: interactive.value,
        dragBoundFunc: (pos, event) => dragBound(icon.key, pos, event),
        name: icon.key,
      },
      image: image && { image, width: s, height: s, offsetX: s / 2, offsetY: s / 2 },
      dot: !image && { radius: 7, fill: '#131416' },
      // a suggestion's box, 6px outside the icon: dashed, solid when selected or pointed at
      // (.mk-suggested in the prototype)
      box: icon.suggested && {
        width: s + 12,
        height: s + 12,
        offsetX: s / 2 + 6,
        offsetY: s / 2 + 6,
        stroke: '#24589e', // --ink-blue
        strokeWidth: 2,
        dash: icon.key === selected || icon.key === linked ? [] : [5, 3],
        fill: 'rgba(232, 238, 247, 0.55)',
        cornerRadius: 6,
      },
      // the selection ring, 5px outside the icon (.mk[aria-pressed] in the prototype)
      ring: !icon.suggested &&
        (icon.key === selected || icon.key === linked) && {
          width: s + 10,
          height: s + 10,
          offsetX: s / 2 + 5,
          offsetY: s / 2 + 5,
          stroke: '#24589e', // --ink-blue
          strokeWidth: 2,
          cornerRadius: 6,
          listening: false,
        },
    }
  }),
)

// ---- selecting and moving ----
// Konva's events bubble from a shape up to the stage, like DOM events, so the stage listens once
// for every icon. Each icon's group is named with its key.
const keyOf = (node) => node?.findAncestor?.('Group', true)?.name() || null
function onPress(event) {
  if (event.evt?.button > 0) return // a middle-button drag moves around the page instead
  const key = keyOf(event.target)
  if (key) emit('select', key)
}
function onDragMove(event) {
  emit('point', toPercent(event.target.position(), { width, height }))
}
function onDragEnd(event) {
  const key = keyOf(event.target)
  if (key) emit('move', key, toPercent(event.target.position(), { width, height }))
  emit('point', null)
  guides.value = null
}
function onStageClick(event) {
  if (event.target === event.target.getStage() && interactive.value) emit('select', null)
}
// a hand over icons that can be dragged
function onOver(event) {
  const stage = event.target.getStage?.()
  if (stage) stage.container().style.cursor = keyOf(event.target) && interactive.value ? 'grab' : ''
}

// ---- placing: the ghost under the pointer, a click to place, or a drop from the palette ----
const hover = shallowRef(null) // { x, y } percent while an icon type is armed
function percentAt(event) {
  const box = event.currentTarget.getBoundingClientRect()
  return toPercent({ x: event.clientX - box.left, y: event.clientY - box.top }, box)
}
function onPointerMove(event) {
  if (!armed || locked) return
  hover.value = percentAt(event)
  emit('point', hover.value)
}
// placing stopped (Esc, Stop, or the icon type clicked again): the ghost and ruler marks go too
watch(
  () => armed,
  (type) => {
    if (!type) onPointerLeave()
  },
)
function onPointerLeave() {
  if (!hover.value) return
  hover.value = null
  emit('point', null)
}
function onClick(event) {
  if (!armed || locked || !editable) return
  emit('place', { type: armed, ...percentAt(event) })
}

function onDragOver(event) {
  if (!editable || !event.dataTransfer?.types.includes(ICON_DRAG_TYPE)) return
  event.preventDefault() // allows the drop
  event.dataTransfer.dropEffect = 'copy'
}
function onDrop(event) {
  const type = event.dataTransfer?.getData(ICON_DRAG_TYPE)
  if (!editable || !ICON_TYPES[type]) return
  event.preventDefault()
  emit('place', { type, ...percentAt(event), select: true })
}

const ghost = computed(() => (armed && hover.value && glyphs.value?.[armed]?.src) || null)
const fmt = (n) => n.toFixed(2)

// A canvas is one picture to a screen reader, so each icon is also a (visually hidden) button.
// Tabbing onto one selects it, so its blue ring shows where the keyboard is; then the arrow
// keys nudge it and Delete removes it. data-x/data-y carry the stored values in full.
const round = (n) => Math.round(n * 10) / 10
const described = computed(() =>
  icons.map((icon) => ({
    key: icon.key,
    x: icon.position_x,
    y: icon.position_y,
    text:
      `${ICON_TYPES[icon.icon_type]?.label ?? icon.icon_type}, ` +
      (icon.suggested ? `suggested in ${icon.room}, not accepted yet, ` : '') +
      `${round(icon.position_x)}% across, ${round(icon.position_y)}% down`,
  })),
)
</script>

<template>
  <div
    class="icon-layer"
    @pointermove="onPointerMove"
    @pointerleave="onPointerLeave"
    @click="onClick"
    @dragover="onDragOver"
    @drop="onDrop"
  >
    <VStage
      :config="{ width, height }"
      @pointerdown="onPress"
      @dragmove="onDragMove"
      @dragend="onDragEnd"
      @mouseover="onOver"
      @click="onStageClick"
      @tap="onStageClick"
    >
      <VLayer>
        <VGroup v-for="shape in shapes" :key="shape.key" :config="shape.group">
          <VRect v-if="shape.box" :config="shape.box" />
          <VImage v-if="shape.image" :config="shape.image" />
          <VCircle v-else :config="shape.dot" />
          <VRect v-if="shape.ring" :config="shape.ring" />
        </VGroup>
      </VLayer>
    </VStage>

    <template v-if="guides">
      <span v-if="guides.x !== null" class="guide guide-x" :style="{ left: `${guides.x}%` }"></span>
      <span v-if="guides.y !== null" class="guide guide-y" :style="{ top: `${guides.y}%` }"></span>
    </template>
    <template v-if="ghost">
      <span class="guide guide-x" :style="{ left: `${hover.x}%` }"></span>
      <span class="guide guide-y" :style="{ top: `${hover.y}%` }"></span>
      <img class="ghost" :src="ghost" alt="" :style="{ left: `${hover.x}%`, top: `${hover.y}%` }" />
      <span class="ghost-chip num" :style="{ left: `${hover.x}%`, top: `${hover.y}%` }">
        {{ fmt(hover.x) }}% · {{ fmt(hover.y) }}%
      </span>
    </template>

    <ul v-if="described.length" class="sr" aria-label="Icons on this page">
      <li v-for="item in described" :key="item.key">
        <button
          v-if="editable"
          type="button"
          :aria-pressed="item.key === selected"
          :data-x="item.x"
          :data-y="item.y"
          @focus="emit('select', item.key)"
          @click.stop="emit('select', item.key)"
        >
          {{ item.text }}
        </button>
        <template v-else>{{ item.text }}</template>
      </li>
    </ul>
  </div>
</template>

<style scoped>
.icon-layer {
  position: absolute;
  inset: 0;
}
</style>
