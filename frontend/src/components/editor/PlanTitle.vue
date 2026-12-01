<script setup>
import { nextTick, ref, useTemplateRef } from 'vue'
import AppIcon from '@/components/AppIcon.vue'

// The plan's name in the top bar. In the editor it's a button: click it (or press F2) and it
// becomes a field; Enter keeps the new name, Esc puts the old one back. The new name is saved
// with the plan, by Save. In the viewer it's plain text.
const name = defineModel({ type: String, required: true })
const { editable = true } = defineProps({ editable: { type: Boolean, default: true } })

const editing = ref(false)
const draft = ref('')
const field = useTemplateRef('field')

function start() {
  if (!editable) return
  draft.value = name.value
  editing.value = true
  nextTick(() => {
    field.value?.focus()
    field.value?.select()
  })
}
function finish() {
  if (!editing.value) return
  const trimmed = draft.value.trim()
  if (trimmed) name.value = trimmed // a blank name keeps the old one
  editing.value = false
}
function cancel() {
  editing.value = false
}
defineExpose({ start, finish })
</script>

<template>
  <template v-if="editing">
    <label class="sr" for="rename">Plan name</label>
    <input
      id="rename"
      ref="field"
      v-model="draft"
      class="input rename"
      maxlength="120"
      title="Enter to keep · Esc to cancel"
      aria-describedby="rename-help"
      @keydown.enter.prevent="finish"
      @keydown.esc.stop.prevent="cancel"
      @blur="finish"
    />
    <span id="rename-help" class="sr">
      Enter keeps the new name, Esc cancels. The name is saved with the plan.
    </span>
  </template>
  <button
    v-else-if="editable"
    type="button"
    class="title-btn"
    :aria-label="`Rename plan: ${name}`"
    aria-keyshortcuts="F2"
    title="Rename · F2"
    @click="start"
  >
    <span>{{ name }}</span
    ><AppIcon name="edit" :size="16" />
  </button>
  <template v-else>{{ name }}</template>
</template>
