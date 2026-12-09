<script setup>
import { computed, nextTick, ref, watch } from 'vue'
import AppDialog from '@/components/AppDialog.vue'
import AppIcon from '@/components/AppIcon.vue'
import { uploadPlan } from '@/api/plans'
import { countPages } from '@/pdf/pdf'
import { count } from '@/format'
import { UNREADABLE, formatMb, formatProgress, nameFromFile, problemWith } from './pdf-file'

// New plan (prototypes/dashboard/, dialogs create, create-uploading, create-error, create-notpdf).
// It opens once a PDF has been picked or dropped: the file is checked first (size, that it
// really is a PDF, and that PDF.js can open it, which also counts its pages), the name is filled
// in from the file name, and Create plan uploads it with a progress bar at its true ratio. The new plan then opens in the editor (`created`).
const open = defineModel('open', { type: Boolean, required: true })
const { file } = defineProps({ file: { type: File, default: null } })
const emit = defineEmits(['choose', 'created']) // choose: pick another file

const name = ref('')
const problem = ref('') // what's wrong with the file, as a sentence
const serverError = ref('') // the API refused the upload
const upload = ref(null) // { sent, total, cancel } while uploading
const checking = ref(false) // reading the file to see that it's a PDF we can open
const pages = ref(null) // how many pages it has, once counted

watch(
  () => file,
  async (chosen) => {
    serverError.value = ''
    problem.value = ''
    pages.value = null
    if (!chosen) return
    name.value = nameFromFile(chosen.name)
    checking.value = true
    let found = await problemWith(chosen)
    // It looks like a PDF: open it as the editor will, which says how many pages it has.
    const counted = found ? null : await countPages(chosen)
    if (chosen !== file) return // another file was chosen meanwhile; its own check decides
    if (!found && counted === null) found = UNREADABLE
    problem.value = found
    pages.value = counted
    checking.value = false
    if (!found) nextTick(() => document.getElementById('plan-name')?.focus())
  },
  { immediate: true },
)

// The dialog closed mid-upload (a second Esc can close a dialog whatever the page says): the
// upload stops too, so it can't open a plan later from a dialog that's gone.
watch(open, (isOpen) => !isOpen && upload.value?.cancel())

// The server's refusals that are about the file show on the file; the rest on the name.
const NAME_ERRORS = /^(Give the plan a name|Keep the name)/

// "1.2MB · 2 pages", as the prototype; the size alone until the pages are counted
const size = computed(() => {
  if (!file) return ''
  return pages.value
    ? `${formatMb(file.size)} · ${count(pages.value, 'page')}`
    : formatMb(file.size)
})
const percent = computed(() =>
  upload.value?.total ? Math.round((upload.value.sent / upload.value.total) * 100) : 0,
)

async function create() {
  if (upload.value || problem.value || checking.value) return
  serverError.value = ''
  if (!name.value.trim()) return (serverError.value = 'Give the plan a name.')
  const task = uploadPlan({
    name: name.value.trim(),
    file,
    onProgress: (sent, total) => Object.assign(upload.value, { sent, total }),
  })
  upload.value = { sent: 0, total: file.size, cancel: task.cancel }
  try {
    const plan = await task.promise
    upload.value = null
    open.value = false
    emit('created', plan)
  } catch (err) {
    upload.value = null
    if (err.cancelled) return
    if (err.status >= 400 && !NAME_ERRORS.test(err.message)) problem.value = err.message
    else serverError.value = err.message
  }
}
</script>

<template>
  <!-- while uploading there's no ✕ and Esc does nothing: Cancel upload is the way out -->
  <AppDialog v-model:open="open" title="New plan" :close-button="!upload">
    <form id="create-form" class="create" @submit.prevent="create">
      <div class="file" :class="{ 'file-error': problem }">
        <AppIcon name="pdf" :size="24" :class="{ 'danger-icon': problem }" />
        <span>
          <strong>{{ file?.name }}</strong>
          <small class="num">{{ size }}</small>
        </span>
        <button
          v-if="!problem && !upload"
          type="button"
          class="btn btn-quiet btn-sm"
          @click="emit('choose')"
        >
          Change file
        </button>
        <span v-else></span>
      </div>

      <p v-if="problem" id="file-err" class="error-text">
        <AppIcon name="alert" :size="16" class="error-icon" />{{ problem }}
      </p>

      <div v-else-if="upload" class="upload">
        <div class="row num">
          <span role="status">Uploading “{{ name.trim() }}”</span>
          <span>{{ formatProgress(upload.sent, upload.total) }}</span>
        </div>
        <div
          class="progress"
          role="progressbar"
          aria-label="Upload"
          aria-valuemin="0"
          :aria-valuemax="upload.total"
          :aria-valuenow="upload.sent"
          :aria-valuetext="`${percent}%`"
        >
          <span :style="{ width: `${percent}%` }"></span>
        </div>
      </div>

      <div v-else class="field">
        <label for="plan-name">Plan name</label>
        <input
          id="plan-name"
          v-model="name"
          class="input"
          maxlength="120"
          autocomplete="off"
          name="plan-name"
          :aria-invalid="!!serverError"
          aria-describedby="plan-name-help"
        />
        <p v-if="serverError" id="plan-name-help" class="error-text" role="alert">
          <AppIcon name="alert" :size="16" class="error-icon" />{{ serverError }}
        </p>
        <p v-else id="plan-name-help" class="help">
          {{
            name.trim()
              ? 'From the file name. You can rename it later from the top bar.'
              : 'Give the plan a name.'
          }}
        </p>
      </div>
    </form>

    <template #footer="{ close }">
      <template v-if="problem">
        <button type="button" class="btn btn-quiet left" @click="close">Cancel</button>
        <button
          type="button"
          class="btn btn-primary"
          aria-describedby="file-err"
          autofocus
          @click="emit('choose')"
        >
          Choose another file
        </button>
      </template>
      <template v-else-if="upload">
        <button type="button" class="btn btn-secondary" @click="upload.cancel()">
          Cancel upload
        </button>
        <button type="button" class="btn btn-primary" disabled>Creating…</button>
      </template>
      <template v-else>
        <button type="button" class="btn btn-quiet left" @click="close">Cancel</button>
        <button
          type="submit"
          form="create-form"
          class="btn btn-primary"
          :disabled="checking"
          autofocus
        >
          Create plan
        </button>
      </template>
    </template>
  </AppDialog>
</template>

<style scoped>
.create {
  display: flex;
  flex-direction: column;
  gap: var(--s-4);
}
.error-icon {
  flex: none;
  margin-top: 2px;
}
.danger-icon {
  color: var(--danger);
}
</style>
