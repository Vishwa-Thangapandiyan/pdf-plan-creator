<script setup>
import { computed, defineAsyncComponent, nextTick, onBeforeUnmount, onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import { createSamplePlan, listPlans, renamePlan } from '@/api/plans'
import { count, formatDate, savedWhen } from '@/format'
import AppShell from '@/components/AppShell.vue'
import AppIcon from '@/components/AppIcon.vue'
import IconTile from '@/components/IconTile.vue'
import '@/styles/dashboard.css'

// The dashboard (DESIGN.md §2, prototypes/dashboard/): the drawing register of saved plans, one
// ruled row per plan, the most recently saved first. First run shows where the first plan will
// go, with the sample plan as a way to try the app. Loading shows the register in grey; a failed
// load says so inside the panel, with Try again.
// PDF.js arrives only when a thumbnail is drawn, so the list itself shows straight away.
const PlanThumb = defineAsyncComponent(() => import('@/components/PlanThumb.vue'))
const router = useRouter()
// the sample's page 1 (a copy of docs/design/prototypes/shared/plans/plan-2bhk.svg)
const sampleImage = `${import.meta.env.BASE_URL}sample-plan.svg`

const plans = ref(null) // null while loading
const error = ref('')

async function load() {
  error.value = ''
  plans.value = null
  try {
    plans.value = await listPlans()
  } catch (err) {
    error.value = err.message
  }
}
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
onMounted(() => {
  document.addEventListener('click', closeMenu)
  document.addEventListener('keydown', onKeydown)
})
onBeforeUnmount(() => {
  document.removeEventListener('click', closeMenu)
  document.removeEventListener('keydown', onKeydown)
})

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
  r.saving = true
  try {
    const saved = await renamePlan(r.id, r.name.trim())
    Object.assign(plan, { name: saved.name, updated_at: saved.updated_at })
    renaming.value = null
  } catch (err) {
    r.error = err.message
    r.saving = false
  }
}
</script>

<template>
  <AppShell title="Plans">
    <main class="panel library" aria-labelledby="lib-title" :aria-busy="!plans && !error">
      <!-- error: inside the panel that failed, frame and title kept -->
      <section v-if="error">
        <div class="library-head"><h2 id="lib-title">Saved plans</h2></div>
        <div class="first">
          <p class="note note-error" role="alert">
            <AppIcon name="alert" class="danger-icon" />
            <span>Couldn’t load your plans: {{ error }}</span>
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
          <p class="only-narrow-phone muted">
            Plans are created on a computer or tablet. Saved plans appear here.
          </p>
          <div class="sample">
            <img class="thumb" :src="sampleImage" alt="" />
            <span>
              <strong>Try it on a sample plan</strong>
              <small class="num">2BHK Residence · 2 pages drawn to IS 962 · no icons yet</small>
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
          <h2 id="lib-title">Saved plans</h2>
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
                    :disabled="renaming.saving"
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
                  {{ count(plan.icon_count, 'icon') }} · saved {{ savedWhen(plan.updated_at) }}
                </small>
              </td>
              <td class="col-icons">
                <p v-if="plan.icon_count" class="tally num" :aria-label="tallyLabel(plan)">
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
                  <div v-if="menuFor === plan.id" class="menu" role="menu">
                    <button type="button" role="menuitem" @click="startRename(plan)">Rename</button>
                  </div>
                </span>
              </td>
            </tr>
          </tbody>
        </table>
      </section>
    </main>
  </AppShell>
</template>

<style scoped>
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
