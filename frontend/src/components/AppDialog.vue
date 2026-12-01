<script setup>
import { useId, useTemplateRef, watch, onMounted } from 'vue'
import AppIcon from './AppIcon.vue'

// A native <dialog> in the template's shape (docs/DESIGN.md §9.5): title, one sentence, buttons on the right.
//   <AppDialog v-model:open="deleting" title="Delete plan?">
//     <p>…</p>
//     <template #footer="{ close }"><button class="btn btn-quiet left" @click="close">Cancel</button>…</template>
//   </AppDialog>
// `alert` makes it an alertdialog with no close button (a choice the person must make, like Leave without saving).
// Esc and the close button both end in the dialog's own `close` event, which sets `open` back to false.
const open = defineModel('open', { type: Boolean, required: true })
const {
  title,
  alert = false,
  closeButton = true,
} = defineProps({
  title: { type: String, required: true },
  alert: Boolean,
  closeButton: { type: Boolean, default: true }, // false: no ✕ and no Esc (an upload under way has Cancel upload)
})

const dialog = useTemplateRef('dialog')
const titleId = useId()

function sync(isOpen) {
  const el = dialog.value
  if (!el) return
  if (isOpen && !el.open) el.showModal()
  if (!isOpen && el.open) el.close()
}
watch(open, sync)
onMounted(() => sync(open.value))

function close() {
  open.value = false
}
</script>

<template>
  <dialog
    ref="dialog"
    class="dialog"
    :role="alert ? 'alertdialog' : undefined"
    :aria-labelledby="titleId"
    @close="close"
    @cancel="!closeButton && $event.preventDefault()"
  >
    <div class="dialog-head">
      <h2 :id="titleId">{{ title }}</h2>
      <button
        v-if="!alert && closeButton"
        type="button"
        class="iconbtn"
        aria-label="Close"
        @click="close"
      >
        <AppIcon name="close" />
      </button>
    </div>
    <div class="dialog-body">
      <slot :close="close" />
    </div>
    <div v-if="$slots.footer" class="dialog-foot">
      <slot name="footer" :close="close" />
    </div>
  </dialog>
</template>
