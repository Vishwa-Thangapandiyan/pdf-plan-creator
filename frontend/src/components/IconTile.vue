<script setup>
import { ICON_TYPES } from '@/icon-types'

// An icon type as a list shows it (the palette, the schedule): safety types are IS 16451 tiles,
// a white symbol on a red or green square; everyday types are an ink glyph. Matches glyph() in
// docs/design/prototypes/editor/. Icons drawn on the plan itself come in a later task.
const { type, size } = defineProps({
  type: { type: String, required: true },
  size: Number,
})
const sprite = `${import.meta.env.BASE_URL}icons.svg`
</script>

<template>
  <span class="tile" :class="`tile-${ICON_TYPES[type].kind}`">
    <svg
      v-if="ICON_TYPES[type].kind === 'ink'"
      :width="(size ?? 18) + 4"
      :height="(size ?? 18) + 4"
      fill="none"
      stroke="currentColor"
      stroke-width="1.75"
      stroke-linecap="round"
      stroke-linejoin="round"
      aria-hidden="true"
    >
      <use :href="`${sprite}#i-${ICON_TYPES[type].symbol}`" />
    </svg>
    <svg
      v-else
      :width="size ?? 20"
      :height="size ?? 20"
      fill="none"
      stroke="currentColor"
      :stroke-width="ICON_TYPES[type].kind === 'green' ? 3 : 2"
      stroke-linecap="round"
      stroke-linejoin="round"
      aria-hidden="true"
    >
      <use :href="`${sprite}#i-${ICON_TYPES[type].symbol}`" />
    </svg>
  </span>
</template>
