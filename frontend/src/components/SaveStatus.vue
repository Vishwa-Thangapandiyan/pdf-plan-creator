<script setup>
import AppIcon from './AppIcon.vue'

// The save status beside the h1 (docs/DESIGN.md §9): words with a mark, never a pill.
//   unsaved → ● Unsaved changes   saving → Saving…   saved → ✓ Saved at 14:32   failed → ● Not saved
const { state, savedAt = null } = defineProps({
  state: {
    type: String,
    required: true,
    validator: (value) => ['unsaved', 'saving', 'saved', 'failed'].includes(value),
  },
  savedAt: Date,
})

const time = new Intl.DateTimeFormat('en-GB', { hour: '2-digit', minute: '2-digit' })
</script>

<template>
  <span class="status" :class="`status-${state}`" role="status">
    <template v-if="state === 'unsaved'">Unsaved changes</template>
    <template v-else-if="state === 'saving'">Saving…</template>
    <template v-else-if="state === 'saved'">
      <AppIcon name="check" :size="14" />
      {{ savedAt ? `Saved at ${time.format(savedAt)}` : 'Saved' }}
    </template>
    <template v-else>Not saved</template>
  </span>
</template>
