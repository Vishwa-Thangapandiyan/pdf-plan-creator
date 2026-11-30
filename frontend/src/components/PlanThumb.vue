<script setup>
import { markRaw, onBeforeUnmount, shallowRef } from 'vue'
import { openPdf } from '@/pdf/pdf'
import PdfPage from '@/components/editor/PdfPage.vue'

// Page 1 of a plan, drawn small: the dashboard's thumbnail. It fetches only what page 1 needs.
// Loaded lazily by the dashboard, so the Plans screen shows its list before PDF.js arrives.
// If the PDF can't be read, the grey frame stays empty: the row still works.
const { url, width } = defineProps({
  url: { type: String, required: true }, // the plan's pdf_url
  width: { type: Number, required: true }, // CSS pixels
})

const pdf = shallowRef(null)
const task = openPdf(url, { firstPageOnly: true })
task.promise.then((doc) => (pdf.value = markRaw(doc))).catch(() => {})
onBeforeUnmount(() => task.destroy())
</script>

<template>
  <PdfPage v-if="pdf" :pdf="pdf" :page-number="1" :width="width" />
</template>
