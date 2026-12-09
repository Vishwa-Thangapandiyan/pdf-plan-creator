<script setup>
import {
  computed,
  defineAsyncComponent,
  nextTick,
  onBeforeUnmount,
  onMounted,
  ref,
  useTemplateRef,
} from 'vue'
import { useRouter } from 'vue-router'
import { createSamplePlan, deletePlan, listPlans, renamePlan } from '@/api/plans'
import { count, formatDate, savedWhen } from '@/format'
import AppShell from '@/components/AppShell.vue'
import AppIcon from '@/components/AppIcon.vue'
import IconTile from '@/components/IconTile.vue'
import CreatePlanDialog from '@/create/CreatePlanDialog.vue'
import AppDialog from '@/components/AppDialog.vue'
import { MAX_UPLOAD_MB } from '@/create/pdf-file'
import '@/styles/dashboard.css'

// The dashboard (DESIGN.md §2, prototypes/dashboard/): the drawing register of saved plans, one
// ruled row per plan, the most recently saved first. First run shows where the first plan will
// go, with the sample plan as a way to try the app. Loading shows the register in grey; a failed
// load says so inside the panel, with Try again.
// PDF.js arrives only when a thumbnail is drawn, so the list itself shows straight away.
const PlanThumb = defineAsyncComponent(() => import('@/components/PlanThumb.vue'))
const router = useRouter()
// the sample plan, small (a copy of docs/design/prototypes/shared/plans/plan-commons-2bhk.jpg)
const sampleImage = `${import.meta.env.BASE_URL}sample-plan.jpg`

const plans = ref(null) // null while loading
const error = ref('')

async function load() {
  error.value = ''
  plans.value = null
  try {
    plans.value = await listPlans()
  } catch (err) {
    // as the prototype: what happened, and that nothing is lost
    error.value =
      err.status === 0
        ? 'Couldn’t load your plans: the server didn’t answer.'
        : `Couldn’t load your plans. ${err.message}`
  }
}
// newest save first, as the API sends them (kept after a rename)
const newestFirst = (a, b) =>
  a.updated_at < b.updated_at ? 1 : a.updated_at > b.updated_at ? -1 : 0
onMounted(load)

const meta = computed(() => plans.value && count(plans.value.length, 'plan'))
const safety = (plan) => ({
  ext: plan.icon_counts?.fire_extinguisher ?? 0,
  aid: plan.icon_counts?.first_aid ?? 0,
})
const tallyLabel = (plan) => {
  const { ext, aid } = safety(plan)
  return `${count(plan.icon_count, 'icon')}: ${count(ext, 'fire extinguisher', 'fire extinguishers', 'no fire extinguishers')}, ${aid ? `${aid} first aid` : 'no first aid'}`
}

// ---- the sample plan (first run) ----
const openingSample = ref(false)
const sampleError = ref('')
async function openSample() {
  openingSample.value = true
  sampleError.value = ''
  try {
    const plan = await createSamplePlan()
    router.push({ name: 'editor', params: { id: plan.id } })
  } catch (err) {
    sampleError.value = err.message
    openingSample.value = false
  }
}

// ---- the ⋯ menu: one open at a time; Esc or a click elsewhere closes it ----
const menuFor = ref(null) // the plan id whose menu is open
function toggleMenu(id) {
  menuFor.value = menuFor.value === id ? null : id
  if (menuFor.value) nextTick(() => document.querySelector('.menu [role="menuitem"]')?.focus())
}
function closeMenu(event) {
  if (menuFor.value && !event.target.closest?.('.actions')) menuFor.value = null
}
function onKeydown(event) {
  if (event.key !== 'Escape' || !menuFor.value) return
  const id = menuFor.value
  menuFor.value = null
  document.querySelector(`[data-menu="${id}"]`)?.focus()
}
// ↑ ↓ move between the menu's items; Tab out of it closes it
function onMenuKey(event) {
  const items = [...event.currentTarget.querySelectorAll('[role="menuitem"]')]
  const at = items.indexOf(document.activeElement)
  const step = event.key === 'ArrowDown' ? 1 : -1
  items[(at + step + items.length) % items.length]?.focus()
}
function onMenuFocusOut(event) {
  if (!event.currentTarget.contains(event.relatedTarget)) menuFor.value = null
}
onMounted(() => {
  document.addEventListener('click', closeMenu)
  document.addEventListener('keydown', onKeydown)
})
onBeforeUnmount(() => {
  document.removeEventListener('click', closeMenu)
  document.removeEventListener('keydown', onKeydown)
})

// ---- a new plan: pick a PDF (or drop one anywhere on the page), name it, upload it ----
const picker = useTemplateRef('picker')
const creating = ref(false)
const newFile = ref(null)
function choosePdf() {
  picker.value.value = '' // so choosing the same file again still counts as a change
  picker.value.click()
}
function onPicked(event) {
  const [file] = event.target.files
  if (file) startCreate(file)
}
function startCreate(file) {
  newFile.value = file
  creating.value = true
}
function onCreated(plan) {
  router.push({ name: 'editor', params: { id: plan.id } })
}

// A PDF dragged over the window: the whole panel becomes the drop target.
const dropping = ref(false)
const carriesFiles = (event) => event.dataTransfer?.types?.includes('Files')
function onDragOver(event) {
  if (!carriesFiles(event)) return
  event.preventDefault() // allows the drop (otherwise the browser opens the PDF itself)
  dropping.value = true
}
function onDragLeave(event) {
  if (!event.relatedTarget) dropping.value = false // left the window
}
function onDrop(event) {
  if (!carriesFiles(event)) return
  event.preventDefault()
  dropping.value = false
  const [file] = event.dataTransfer.files
  if (file && !creating.value) startCreate(file)
}
onMounted(() => {
  window.addEventListener('dragover', onDragOver)
  window.addEventListener('dragleave', onDragLeave)
  window.addEventListener('drop', onDrop)
})
onBeforeUnmount(() => {
  window.removeEventListener('dragover', onDragOver)
  window.removeEventListener('dragleave', onDragLeave)
  window.removeEventListener('drop', onDrop)
})

// ---- delete, after asking: it can't be undone ----
const deleting = ref(null) // { plan, busy, error } while the question is open
const askingDelete = computed({
  get: () => !!deleting.value,
  set: (open) => !open && !deleting.value?.busy && (deleting.value = null),
})
function askDelete(plan) {
  menuFor.value = null
  deleting.value = { plan, busy: false, error: '' }
}
async function confirmDelete() {
  const d = deleting.value
  d.busy = true
  d.error = ''
  try {
    await deletePlan(d.plan.id)
  } catch (err) {
    // a 404 means someone else deleted it already: it's gone either way
    if (err.status !== 404) {
      d.error = err.message
      d.busy = false
      return
    }
  }
  plans.value = plans.value.filter((p) => p.id !== d.plan.id)
  deleting.value = null
  // the row (and its ⋯ button) is gone, so focus goes to the register's heading
  nextTick(() => document.getElementById('lib-title')?.focus())
}
const deleteWhat = (plan) =>
  plan.icon_count
    ? `This deletes the plan, its PDF and its ${count(plan.icon_count, 'icon')}. It can’t be undone.`
    : 'This deletes the plan and its PDF. It can’t be undone.'

// ---- rename in place: the name becomes a field; Enter saves, Esc cancels ----
const renaming = ref(null) // { id, name, error, saving }
function startRename(plan) {
  menuFor.value = null
  renaming.value = { id: plan.id, name: plan.name, error: '', saving: false }
  nextTick(() => {
    const field = document.getElementById('rn')
    field?.focus()
    field?.select()
  })
}
async function finishRename() {
  const r = renaming.value
  if (!r || r.saving) return
  const plan = plans.value.find((p) => p.id === r.id)
  if (r.name.trim() === plan.name) return (renaming.value = null)
  if (!r.name.trim()) return refuseRename(r, 'Give the plan a name.')
  r.saving = true
  try {
    const saved = await renamePlan(r.id, r.name.trim())
    Object.assign(plan, { name: saved.name, updated_at: saved.updated_at })
    plans.value.sort(newestFirst) // it's now the most recently saved
    renaming.value = null
  } catch (err) {
    r.saving = false
    refuseRename(r, err.message)
  }
}
// the sentence under the field, and the field focused again to fix it
function refuseRename(r, message) {
  r.error = message
  nextTick(() => document.getElementById('rn')?.focus())
}
</script>

<template>
  <AppShell title="Plans">
    <template #actions>
      <button type="button" class="btn btn-primary only-wide" @click="choosePdf">
        <AppIcon name="plus" :size="16" />Create new plan
      </button>
    </template>

    <main class="panel library" aria-labelledby="lib-title" :aria-busy="!plans && !error">
      <!-- error: inside the panel that failed, frame and title kept -->
      <section v-if="error">
        <div class="library-head"><h2 id="lib-title">Saved plans</h2></div>
        <div class="first">
          <p class="note note-error" role="alert">
            <AppIcon name="alert" class="danger-icon" />
            <span> {{ error }} They’re stored on the server, so nothing has been lost. </span>
            <button type="button" class="btn btn-secondary btn-sm" @click="load">Try again</button>
          </p>
        </div>
      </section>

      <!-- loading: the register in grey -->
      <section v-else-if="!plans" aria-label="Loading plans">
        <div class="library-head">
          <h2 id="lib-title">Saved plans</h2>
          <span class="meta">Loading…</span>
        </div>
        <table class="register" aria-hidden="true">
          <tbody>
            <tr v-for="w in [180, 140, 200]" :key="w">
              <td><span class="skeleton thumb" style="border: 0"></span></td>
              <td><span class="skeleton sk" :style="{ width: `${w}px` }"></span></td>
              <td class="col-icons"><span class="skeleton sk" style="width: 90px"></span></td>
              <td class="col-created"><span class="skeleton sk" style="width: 90px"></span></td>
              <td class="col-saved"><span class="skeleton sk" style="width: 90px"></span></td>
              <td></td>
            </tr>
          </tbody>
        </table>
      </section>

      <!-- first run: the frame and title stay; the first action sits where the rows will be -->
      <section v-else-if="plans.length === 0">
        <div class="library-head">
          <h2 id="lib-title">Saved plans</h2>
          <span class="meta">None yet</span>
        </div>
        <div class="first">
          <div class="slot only-wide">
            <AppIcon name="upload" :size="24" />
            <strong>Drop a floor plan PDF on this page to start your first plan</strong>
            <span>
              PDF only, up to {{ MAX_UPLOAD_MB }}MB. Plans with several pages (ground floor, first
              floor) are fine.
            </span>
            <button type="button" class="btn btn-secondary" @click="choosePdf">Choose a PDF</button>
          </div>
          <p class="only-narrow-phone muted">
            Plans are created on a computer or tablet. Saved plans appear here.
          </p>
          <div class="sample">
            <img class="thumb" :src="sampleImage" alt="" />
            <span>
              <strong
                ><span class="only-wide">Or try it on a sample plan first</span
                ><span class="only-narrow-phone">Try it on a sample plan</span></strong
              >
              <small class="num"
                >2BHK bungalow · a real plan from Wikimedia Commons · no icons yet</small
              >
              <!-- CC BY-SA asks for the author and the licence wherever the plan is offered -->
              <small
                >By Jithurad4539,
                <a href="https://commons.wikimedia.org/wiki/File:2_bhk_Bungalow_floor_plan.jpg"
                  >CC BY-SA 4.0</a
                ></small
              >
            </span>
            <button
              type="button"
              class="btn btn-secondary"
              :disabled="openingSample"
              @click="openSample"
            >
              {{ openingSample ? 'Opening…' : 'Open the sample' }}
            </button>
          </div>
          <p v-if="sampleError" class="error-text" role="alert">{{ sampleError }}</p>
        </div>
      </section>

      <!-- the register -->
      <section v-else>
        <div class="library-head">
          <h2 id="lib-title" tabindex="-1">Saved plans</h2>
          <span class="meta num">{{ meta }}</span>
        </div>
        <table class="register">
          <thead>
            <tr>
              <th scope="col"><span class="sr">Page 1</span></th>
              <th scope="col">Plan</th>
              <th scope="col" class="col-icons">Icons</th>
              <th scope="col" class="col-created">Created</th>
              <th scope="col" class="col-saved" aria-sort="descending">
                Last saved<AppIcon name="down" :size="12" />
              </th>
              <th scope="col"><span class="sr">Actions</span></th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="(plan, i) in plans" :key="plan.id">
              <td>
                <RouterLink :to="`/plans/${plan.id}`" tabindex="-1" aria-hidden="true">
                  <span class="thumb plan-thumb">
                    <PlanThumb :url="plan.pdf_url" :width="94" />
                  </span>
                </RouterLink>
              </td>
              <td class="name">
                <template v-if="renaming?.id === plan.id">
                  <label class="sr" for="rn">Plan name</label>
                  <input
                    id="rn"
                    v-model="renaming.name"
                    class="input"
                    maxlength="120"
                    aria-describedby="rn-help"
                    :aria-invalid="!!renaming.error"
                    :readonly="renaming.saving"
                    :aria-busy="renaming.saving"
                    @keydown.enter.prevent="finishRename"
                    @keydown.esc.stop="renaming = null"
                    @blur="finishRename"
                  />
                  <small v-if="renaming.error" id="rn-help" class="error-text" role="alert">
                    {{ renaming.error }}
                  </small>
                  <small v-else id="rn-help">Enter to save · Esc to cancel</small>
                </template>
                <RouterLink v-else :to="`/plans/${plan.id}`">{{ plan.name }}</RouterLink>
                <small class="num">{{ count(plan.page_count ?? 1, 'page') }}</small>
                <small class="phone num">
                  <!-- mid-sentence, so "saved today, 11:05" -->
                  {{ count(plan.icon_count, 'icon') }} · saved
                  {{ savedWhen(plan.updated_at).replace(/^Today/, 'today') }}
                </small>
              </td>
              <td class="col-icons">
                <p
                  v-if="plan.icon_count"
                  class="tally num"
                  :aria-label="tallyLabel(plan)"
                  :title="tallyLabel(plan)"
                >
                  <span :class="{ none: !safety(plan).ext }">
                    <IconTile type="fire_extinguisher" :size="13" />
                    {{ safety(plan).ext }}
                  </span>
                  <span :class="{ none: !safety(plan).aid }">
                    <IconTile type="first_aid" :size="13" />
                    {{ safety(plan).aid }}
                  </span>
                  <span class="total">{{ plan.icon_count }} in all</span>
                </p>
                <span v-else class="muted">No icons yet</span>
              </td>
              <td class="date col-created num">{{ formatDate(plan.created_at) }}</td>
              <td class="date col-saved num">
                <strong v-if="i === 0">{{ savedWhen(plan.updated_at) }}</strong>
                <template v-else>{{ savedWhen(plan.updated_at) }}</template>
              </td>
              <td>
                <span class="actions">
                  <RouterLink class="btn btn-secondary btn-sm" :to="`/plans/${plan.id}`">
                    View
                  </RouterLink>
                  <RouterLink class="btn btn-quiet btn-sm edit" :to="`/plans/${plan.id}/edit`">
                    Edit
                  </RouterLink>
                  <button
                    type="button"
                    class="iconbtn iconbtn-sm"
                    :data-menu="plan.id"
                    :aria-label="`More for ${plan.name}`"
                    aria-haspopup="menu"
                    :aria-expanded="menuFor === plan.id"
                    @click="toggleMenu(plan.id)"
                  >
                    <AppIcon name="more" />
                  </button>
                  <div
                    v-if="menuFor === plan.id"
                    class="menu"
                    role="menu"
                    @keydown.down.prevent="onMenuKey"
                    @keydown.up.prevent="onMenuKey"
                    @focusout="onMenuFocusOut"
                  >
                    <button type="button" role="menuitem" @click="startRename(plan)">Rename</button>
                    <hr />
                    <button type="button" role="menuitem" class="danger" @click="askDelete(plan)">
                      Delete plan…
                    </button>
                  </div>
                </span>
              </td>
            </tr>
          </tbody>
        </table>
        <div class="foot-slot only-wide">
          <div class="slot">
            <AppIcon name="upload" :size="20" />
            <span>
              <strong>Drop a floor plan PDF on this page</strong> to start a new plan. PDF only, up
              to {{ MAX_UPLOAD_MB }}MB.
            </span>
            <button type="button" class="btn btn-quiet btn-sm" @click="choosePdf">
              Choose a PDF
            </button>
          </div>
        </div>
      </section>

      <div v-if="dropping" class="drop-over" aria-hidden="true">
        <AppIcon name="upload" :size="28" />
        <strong>Drop to start a new plan</strong>
        <span>PDF only, up to {{ MAX_UPLOAD_MB }}MB</span>
      </div>
    </main>

    <input
      ref="picker"
      type="file"
      accept="application/pdf,.pdf"
      class="sr"
      tabindex="-1"
      aria-hidden="true"
      @change="onPicked"
    />
    <AppDialog
      v-model:open="askingDelete"
      :title="deleting ? `Delete “${deleting.plan.name}”?` : 'Delete plan?'"
      :close-button="!deleting?.busy"
      alert
    >
      <p v-if="deleting">{{ deleteWhat(deleting.plan) }}</p>
      <p v-if="deleting?.error" class="error-text" role="alert">{{ deleting.error }}</p>
      <template #footer="{ close }">
        <button type="button" class="btn btn-secondary" autofocus @click="close">Keep plan</button>
        <button
          type="button"
          class="btn btn-danger"
          :disabled="deleting?.busy"
          @click="confirmDelete"
        >
          {{ deleting?.busy ? 'Deleting…' : 'Delete plan' }}
        </button>
      </template>
    </AppDialog>

    <CreatePlanDialog
      v-model:open="creating"
      :file="newFile"
      @choose="choosePdf"
      @created="onCreated"
    />
  </AppShell>
</template>

<style scoped>
/* a refused rename: the sentence in the danger colour (the register's small text is muted) */
.register .name small.error-text {
  color: var(--danger);
}
#lib-title:focus {
  outline: none; /* focused only to keep keyboard users in place after a delete */
}
/* the thumbnail frame holds page 1 drawn 94px wide; a tall page shows its top */
.plan-thumb {
  display: block;
  overflow: hidden;
}
.danger-icon {
  flex: none;
  color: var(--danger);
}
</style>
