<script setup>
import { onBeforeUnmount, useTemplateRef, watch } from 'vue'
import { drawPage, isCancelled } from '@/pdf/pdf'

// One PDF page drawn on a <canvas>, `width` CSS pixels wide (its height follows the page's shape).
// Used for the plan in the centre and for the thumbnails in the page list.
// Drawing takes a moment, so a new size is drawn off-screen first and then copied in one go:
// the old picture stays (briefly stretched) instead of flashing white while you zoom.
const {
  pdf,
  pageNumber,
  width,
  delay = 0,
} = defineProps({
  pdf: { type: Object, required: true }, // the PDF.js document (kept out of Vue's reactivity)
  pageNumber: { type: Number, required: true },
  width: { type: Number, required: true },
  delay: Number, // ms to wait after a size change before redrawing (zooming sends many in a row)
})
const emit = defineEmits(['drawn', 'failed'])

const canvas = useTemplateRef('canvas')
let page = null
let task = null
let timer = null
let ratio = 0 // height ÷ width of the page as displayed

async function load() {
  const asked = pageNumber
  const loaded = await pdf.getPage(asked)
  if (asked !== pageNumber) return // another page was asked for meanwhile
  page = loaded
  const { width: w, height: h } = page.getViewport({ scale: 1 })
  ratio = h / w
  resize()
  draw()
}

function resize() {
  if (!canvas.value || !ratio) return
  canvas.value.style.width = `${width}px`
  canvas.value.style.height = `${Math.round(width * ratio)}px`
}

async function draw() {
  if (!page || !canvas.value) return
  task?.cancel()
  const offscreen = document.createElement('canvas')
  task = drawPage(page, offscreen, width)
  try {
    await task.promise
  } catch (err) {
    if (!isCancelled(err)) emit('failed', err)
    return
  }
  const shown = canvas.value
  if (!shown) return
  shown.width = offscreen.width
  shown.height = offscreen.height
  shown.getContext('2d').drawImage(offscreen, 0, 0)
  emit('drawn')
}

watch(
  () => [pdf, pageNumber],
  () => load().catch((err) => emit('failed', err)),
  { immediate: true },
)
watch(
  () => width,
  () => {
    resize()
    clearTimeout(timer)
    timer = setTimeout(draw, delay)
  },
)
onBeforeUnmount(() => {
  clearTimeout(timer)
  task?.cancel()
})
</script>

<template>
  <canvas ref="canvas" class="pdf-page"></canvas>
</template>

<style scoped>
.pdf-page {
  display: block;
}
</style>
