<script setup>
// One glyph from the shared icon sprite, public/icons.svg (a byte-for-byte copy of
// docs/design/prototypes/shared/icons.svg). The sprite's shapes carry no stroke of their own,
// so this <svg> sets it: one family, a 1.75 stroke in the text colour.
//   <AppIcon name="undo" />  draws the symbol #i-undo
const { name, size = 18 } = defineProps({
  name: { type: String, required: true },
  size: Number,
})
const sprite = `${import.meta.env.BASE_URL}icons.svg`
</script>

<template>
  <svg
    :width="size"
    :height="size"
    fill="none"
    stroke="currentColor"
    stroke-width="1.75"
    stroke-linecap="round"
    stroke-linejoin="round"
    aria-hidden="true"
  >
    <use :href="`${sprite}#i-${name}`" />
  </svg>
</template>
