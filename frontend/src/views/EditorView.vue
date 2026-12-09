<script setup>
import {
  computed,
  markRaw,
  onBeforeUnmount,
  onMounted,
  ref,
  shallowRef,
  useTemplateRef,
  watch,
} from 'vue'
import { fetchPlan } from '@/api/plans'
import { listIconTypes } from '@/api/icon-types'
import { openPdf, pdfErrorText } from '@/pdf/pdf'
import { useIconHistory, where } from '@/editor/icon-history'
import { useSaving } from '@/editor/use-saving'
import { usePageText } from '@/editor/page-text'
import { onBeforeRouteLeave, useRouter } from 'vue-router'
import { count } from '@/format'
import { ICON_TYPES, addIconTypes } from '@/icon-types'
import { nudged, shortcutFor } from '@/editor/shortcuts'
import AppShell from '@/components/AppShell.vue'
import AppIcon from '@/components/AppIcon.vue'
import SaveStatus from '@/components/SaveStatus.vue'
import EditorPalette from '@/components/editor/EditorPalette.vue'
import EditorCanvas from '@/components/editor/EditorCanvas.vue'
import EditorSide from '@/components/editor/EditorSide.vue'
import KeyboardSheet from '@/components/editor/KeyboardSheet.vue'
import PlanTitle from '@/components/editor/PlanTitle.vue'
import AppDialog from '@/components/AppDialog.vue'
import '@/styles/editor.css'

// The editor (docs/DESIGN.md §2.1): icon types and pages on the left, the plan in the middle,
// the Agent and Legend panel on the right. At 768–1180px the panel docks under the plan
// (styles/editor.css, copied from the prototype), and it starts closed there. Closing the panel sets
// data-panel="closed" on the frame, and editor.css hides it and gives the plan the room.
// mode 'view' is the viewer (/plans/:id): the same screen, read-only, with Edit plan and Back to
// plans in the top bar. The prototype's view-mode styles key on html[data-mode="view"].
const {
  id,
  mode = 'edit',
  pageInUrl = null,
} = defineProps({
  id: { type: String, required: true },
  mode: { type: String, default: 'edit' }, // 'edit' or 'view'
  pageInUrl: [String, Array], // ?page=2 from the address (the router's props, router/index.js)
})
const viewing = computed(() => mode === 'view')

const plan = ref(null)
const error = ref('')
const gone = ref(false) // a 404: the plan was deleted, so trying again can't help
const page = ref(1)
const zoom = ref(100)
// The Agent tab opens first when editing; the viewer and phones (which can't edit) show the Legend.
const tab = ref(
  mode !== 'view' && window.matchMedia?.('(min-width: 768px)').matches !== false
    ? 'agent'
    : 'legend',
)
const linked = ref(null) // a suggestion pointed at in the Agent tab, outlined on the plan
// The text printed on each page, read once per page while editing: the Agent tab lists its
// rooms, and the readout names the room near the selected icon.
const pageText = usePageText(() => id)
const here = computed(() => pageText.of(page.value))
watch(
  () => [plan.value, page.value, viewing.value],
  () => plan.value && !viewing.value && pageText.load(page.value),
  { immediate: true },
)
const selected = ref(null) // the selected icon's key
const armed = ref(null) // the icon type a click on the plan places
const history = useIconHistory() // the icons as edited, with undo (Save sends them, Step 4)
watch(
  viewing,
  (isView, wasView) => {
    if (isView) document.documentElement.dataset.mode = 'view'
    else delete document.documentElement.dataset.mode
    if (wasView !== undefined) tab.value = isView ? 'legend' : 'agent'
    armed.value = null
    selected.value = null
    // Back to the viewer from the editor (after Leave without saving): show the plan as saved,
    // not the edits that were just left behind.
    if (isView && wasView === false) load()
  },
  { immediate: true, flush: 'sync' },
)
onBeforeUnmount(() => delete document.documentElement.dataset.mode)
const panelOpen = ref(window.matchMedia?.('(min-width: 1181px)').matches ?? true)

let loading = 0 // each load's number, so a slow earlier answer can't replace a newer one
async function load() {
  const mine = ++loading
  plan.value = null
  error.value = ''
  gone.value = false
  page.value = 1
  selected.value = null
  armed.value = null
  try {
    // your own icon types (#29) come first, so a plan with a "Piano" on it can be drawn
    const [loaded, own] = await Promise.all([fetchPlan(id), listIconTypes()])
    if (mine !== loading) return
    addIconTypes(own)
    plan.value = loaded
    page.value = pageFrom(pageInUrl, loaded.page_count)
    pageToUrl(page.value) // tidies an address that named a page this plan doesn't have
    history.reset(loaded.icons)
    saving.reset(loaded)
  } catch (err) {
    if (mine !== loading) return
    error.value = err.message
    gone.value = err.status === 404
    return
  }
  openDocument()
}
watch(() => id, load, { immediate: true })

// The plan's PDF, opened by PDF.js. shallowRef + markRaw keep Vue from wrapping the PDF.js object
// in its reactive proxy, which PDF.js's private fields don't survive.
const pdf = shallowRef(null)
const pdfError = ref('')
let pdfTask = null

async function openDocument() {
  pdfTask?.destroy()
  pdf.value = null
  pdfError.value = ''
  const task = openPdf(plan.value.pdf_url)
  pdfTask = task
  try {
    const doc = await task.promise
    if (pdfTask === task) pdf.value = markRaw(doc)
  } catch (err) {
    if (pdfTask === task) pdfError.value = pdfErrorText(err, plan.value.id)
  }
}
onBeforeUnmount(() => pdfTask?.destroy())

// The PDF itself knows its pages. Until it opens, the API's count stands in (null for plans made
// before the API counted pages, so those show one page until then).
const pageCount = computed(() => pdf.value?.numPages ?? plan.value?.page_count ?? 1)

// ---- the page in the address ----
// /plans/7/edit?page=2 opens page 2, so a refresh or a shared link shows the same page. Turning
// the page updates the address with replace, not push: Back leaves the plan rather than stepping
// back through every page turned. Page 1 needs no ?page.
// A page that isn't a whole number of this plan's pages ("abc", 0, 99) opens the nearest real one.
function pageFrom(value, count) {
  const number = Math.trunc(Number(Array.isArray(value) ? value[0] : value))
  if (!Number.isFinite(number) || number < 1) return 1
  return count ? Math.min(number, count) : number
}
// a plan saved before the API counted its pages learns its count only when the PDF opens
watch(pageCount, (count) => page.value > count && (page.value = count))
function pageToUrl(number) {
  if (!router || !plan.value) return // nothing to write while a plan is loading
  const { page: inUrl, ...rest } = router.currentRoute.value.query
  const wanted = number > 1 ? String(number) : undefined
  if (inUrl === wanted) return
  router.replace({ query: wanted ? { ...rest, page: wanted } : rest })
}
watch(page, pageToUrl)
// the address changed by hand, or by a link to another page of this plan
watch(
  () => pageInUrl,
  (value) => plan.value && (page.value = pageFrom(value, pageCount.value)),
)
const iconsOn = (number) => history.icons.value.filter((icon) => icon.page_number === number)
// the pages list counts the plan's icons and, apart, the suggestions waiting on each page
// every icon type on this plan, suggestions and unsaved icons too, and any Undo can bring back:
// your own can't be removed then
const typesInUse = computed(() => [...history.typesKept.value])
const iconCounts = computed(() =>
  Array.from(
    { length: pageCount.value },
    (_, i) => iconsOn(i + 1).filter((icon) => !icon.suggested).length,
  ),
)
const suggestedCounts = computed(() =>
  Array.from(
    { length: pageCount.value },
    (_, i) => iconsOn(i + 1).filter((icon) => icon.suggested).length,
  ),
)
// suggestions show only where they can be reviewed: not on a phone, not in the viewer
const pageIcons = computed(() =>
  iconsOn(page.value).filter((icon) => editing.value || !icon.suggested),
)
watch(page, () => (selected.value = null)) // the selection belongs to the page it's on

// ---- editing: each change goes through the history, so it can be undone ----
// `select`: a dropped icon, or one placed with Enter, is selected, ready to nudge with the arrow
// keys. While placing with clicks, nothing is selected: the next click places another.
function place({ type, x, y, select }) {
  const key = history.add({
    page_number: page.value,
    icon_type: type,
    position_x: x,
    position_y: y,
  })
  if (select) selected.value = key
}
// Enter on an icon type, or Enter while one is armed: one at the centre of the view, selected
function placeAtCentre(type) {
  const at = canvas.value?.viewCentre()
  if (!at) return
  armed.value = null
  place({ type, ...at, select: true })
}
function move(key, at) {
  history.move(key, at)
}
function remove(key) {
  history.remove(key)
  if (selected.value === key) selected.value = null
}
// ---- the agent's suggestions (AgentPanel.vue): one change each, so each can be undone ----
function suggest(list) {
  history.suggest(list)
  // The agent can place on any page (issue #21). If none of its icons are on the page on screen,
  // go to the first one's page, so they appear as soon as they are suggested (spec §11.4).
  if (list.length && !list.some((icon) => icon.page_number === page.value)) {
    page.value = list[0].page_number
  }
}
function accept(keys) {
  history.accept(keys)
}
function reject(keys) {
  history.removeAll(keys)
  if (keys.includes(selected.value)) selected.value = null
}
const waiting = computed(() => history.icons.value.filter((icon) => icon.suggested))
// pointing at a suggestion's row in the panel, or clicking it, shows it on its page
function showSuggestion(key) {
  const icon = history.icons.value.find((i) => i.key === key)
  if (icon && icon.page_number !== page.value) page.value = icon.page_number
  selected.value = key
}

function undo() {
  const before = history.icons.value
  history.undo()
  follow(before)
}
function redo() {
  const before = history.icons.value
  history.redo()
  follow(before)
}
// Undo and redo show what they changed: if it was on another page, go there. And an icon that
// undo took away can't stay selected.
function follow(before) {
  const after = history.icons.value
  const same = (a, b) => a.position_x === b.position_x && a.position_y === b.position_y
  const changed =
    after.find((icon) => !before.some((b) => b.key === icon.key && same(b, icon))) ??
    before.find((icon) => !after.some((a) => a.key === icon.key))
  if (changed && changed.page_number !== page.value) page.value = changed.page_number
  if (!after.some((icon) => icon.key === selected.value)) selected.value = null
}

// ---- saving (editor/use-saving.js) ----
// Save with suggestions still waiting asks first: they aren't part of the plan until accepted.
const askingSave = ref(false)
function requestSave() {
  if (waiting.value.length) askingSave.value = true
  else save()
}
async function acceptAllAndSave() {
  askingSave.value = false
  accept(waiting.value.map((icon) => icon.key))
  await save()
}
function saveWithout() {
  askingSave.value = false
  save()
}
const saving = useSaving({ planId: () => id, history })
const unsaved = saving.unsaved
const title = useTemplateRef('title')

// "Plan saved" shows under Save for a few seconds, or until the next change.
const justSaved = ref(false)
let savedTimer = null
async function save() {
  justSaved.value = false
  const ok = await saving.save()
  if (!ok) return false
  justSaved.value = true
  clearTimeout(savedTimer)
  savedTimer = setTimeout(() => (justSaved.value = false), 6000)
  return true
}
watch(unsaved, (changed) => changed && (justSaved.value = false))

// ---- Download PDF (#24) ----
// The server draws the *saved* icons onto a copy of the PDF. With unsaved changes the editor
// asks first: save them into the download, or download the plan as it was saved.
const exportUrl = computed(() => `/api/plans/${encodeURIComponent(id)}/export`)
const askingDownload = ref(false)
function onDownload(event) {
  if (viewing.value || !unsaved.value) return // the link downloads as it is
  event.preventDefault()
  askingDownload.value = true
}
function download() {
  const link = Object.assign(document.createElement('a'), { href: exportUrl.value, download: '' })
  document.body.append(link)
  link.click()
  link.remove()
}
function downloadSaved() {
  askingDownload.value = false
  download()
}
async function saveAndDownload() {
  askingDownload.value = false
  if (await save()) download() // a failed save says so beside the title, and nothing downloads
}
onBeforeUnmount(() => clearTimeout(savedTimer))
// "4 icons on 2 pages": the pages that have icons, not the PDF's page count
const savedSummary = computed(() => {
  const icons = history.icons.value
  if (!icons.length) return 'no icons yet'
  const pages = new Set(icons.map((icon) => icon.page_number)).size
  return `${count(icons.length, 'icon')} on ${count(pages, 'page')}`
})

// Leaving with unsaved changes: closing the tab gets the browser's own question; leaving inside
// the app (Plans, the logo) gets ours, with the choice to save first.
// Suggestions waiting count too: they'd be lost, and the person hasn't looked at them yet.
const wouldLose = computed(
  () => !!plan.value && !viewing.value && (unsaved.value || waiting.value.length > 0),
)
function warnBeforeLeaving(event) {
  if (wouldLose.value) event.preventDefault() // "Leave site?"
}
onMounted(() => window.addEventListener('beforeunload', warnBeforeLeaving))
onBeforeUnmount(() => window.removeEventListener('beforeunload', warnBeforeLeaving))

const router = useRouter()
const leavingTo = ref(null) // where the person was going when we asked
const asking = computed({
  get: () => !!leavingTo.value,
  set: (open) => !open && (leavingTo.value = null),
})
let mayLeave = false
onBeforeRouteLeave((to) => {
  if (mayLeave || !wouldLose.value) return true
  leavingTo.value = to.fullPath
  return false
})
function leave() {
  const to = leavingTo.value
  if (!to) return
  mayLeave = true
  leavingTo.value = null
  router.push(to).finally(() => (mayLeave = false)) // the next leave asks again
}
async function saveAndLeave() {
  if (saving.saving.value) return // a second click while the first save runs
  if (await save()) leave()
  else leavingTo.value = null // the failure shows under Save
}

// ---- keyboard shortcuts (editor/shortcuts.js says which key does what) ----
const canvas = useTemplateRef('canvas')
const showKeys = ref(false)
const chosen = () => pageIcons.value.find((icon) => icon.key === selected.value)

const ACTIONS = {
  help: () => (showKeys.value = true),
  save: () => {
    title.value?.finish() // a rename being typed is kept first
    requestSave()
  },
  accept: () => chosen()?.suggested && accept([selected.value]),
  reject: () => chosen()?.suggested && reject([selected.value]),
  rename: () => title.value?.start(),
  undo,
  redo,
  'zoom-in': () => canvas.value?.zoomIn(),
  'zoom-out': () => canvas.value?.zoomOut(),
  fit: () => canvas.value?.fit(),
  // one step back at a time: stop placing first, then let go of the selected icon
  escape: () => (armed.value ? (armed.value = null) : (selected.value = null)),
  delete: () => !armed.value && chosen() && remove(selected.value),
  place: () => armed.value && placeAtCentre(armed.value),
  nudge: ({ dx, dy }) => {
    const icon = chosen()
    if (icon) move(icon.key, nudged({ x: icon.position_x, y: icon.position_y }, { dx, dy }))
  },
  arm: ({ type }) => (armed.value = armed.value === type ? null : type),
  'next-page': () => page.value < pageCount.value && page.value++,
  'previous-page': () => page.value > 1 && page.value--,
}
// Keys that also mean something to the browser, always taken over in the editor (Ctrl+- at 25%
// does nothing rather than shrink the whole screen). The others only when they act here.
const TAKES_OVER = new Set([
  'save',
  'rename',
  'undo',
  'redo',
  'zoom-in',
  'zoom-out',
  'help',
  'next-page',
  'previous-page',
])

function onKeydown(event) {
  if (!plan.value || !editing.value) return
  const shortcut = shortcutFor(event)
  if (!shortcut) return
  const acts =
    TAKES_OVER.has(shortcut.action) ||
    (shortcut.action === 'nudge' && chosen()) ||
    (shortcut.action === 'delete' && chosen() && !armed.value) ||
    (shortcut.action === 'place' && armed.value) ||
    (['accept', 'reject'].includes(shortcut.action) && chosen()?.suggested)
  if (acts) event.preventDefault() // so Ctrl+Z doesn't also undo in the page, arrows don't scroll
  ACTIONS[shortcut.action](shortcut)
}
// Below 768px the editor is view-only (DESIGN.md §2.1): a phone is too small to place icons
// precisely, so the plan, its icons and the schedule show, and the tools and shortcuts don't.
const phoneQuery = window.matchMedia?.('(max-width: 767px)')
const phone = ref(!!phoneQuery?.matches)
const editing = computed(() => !phone.value && !viewing.value)
function onPhoneChange(event) {
  phone.value = event.matches
  if (event.matches) {
    armed.value = null
    selected.value = null
    zoom.value = 100 // a phone has no zoom controls, so it shows the whole page
  }
}
onMounted(() => phoneQuery?.addEventListener('change', onPhoneChange))
onBeforeUnmount(() => phoneQuery?.removeEventListener('change', onPhoneChange))
onMounted(() => window.addEventListener('keydown', onKeydown))
onBeforeUnmount(() => window.removeEventListener('keydown', onKeydown))
</script>

<template>
  <AppShell
    :crumbs="[{ label: 'Plans', to: '/' }]"
    layout="three"
    :data-panel="panelOpen || viewing ? 'open' : 'closed'"
  >
    <template #title>
      <PlanTitle v-if="plan" ref="title" v-model="saving.name.value" :editable="!viewing" />
      <template v-else-if="error">Plan not opened</template>
      <span v-else class="skeleton title-bar"><span class="sr">Opening the plan…</span></span>
    </template>

    <template v-if="plan && saving.status.value && !viewing" #status>
      <SaveStatus class="edit-only" :state="saving.status.value" :saved-at="saving.savedAt.value" />
    </template>

    <template v-if="plan" #actions>
      <RouterLink class="btn btn-secondary view-only topbtn" to="/">Back to plans</RouterLink>
      <a
        v-if="viewing"
        id="download"
        class="btn btn-secondary topbtn download"
        :href="exportUrl"
        download
        aria-label="Download PDF"
        title="A copy of the PDF with the saved icons drawn on"
        @click="onDownload"
      >
        <AppIcon name="download" :size="16" /><span class="download-label">Download PDF</span>
      </a>
      <RouterLink
        class="btn btn-primary view-only topbtn"
        :to="{ path: `/plans/${id}/edit`, query: page > 1 ? { page } : {} }"
      >
        <AppIcon name="edit" :size="16" />Edit plan
      </RouterLink>
      <div class="tb-group edit-only">
        <button
          type="button"
          class="iconbtn"
          aria-label="Undo"
          aria-keyshortcuts="Control+Z"
          title="Undo · Ctrl+Z"
          :disabled="!history.canUndo.value"
          @click="undo"
        >
          <AppIcon name="undo" />
        </button>
        <button
          type="button"
          class="iconbtn"
          aria-label="Redo"
          aria-keyshortcuts="Control+Shift+Z"
          title="Redo · Ctrl+Shift+Z"
          :disabled="!history.canRedo.value"
          @click="redo"
        >
          <AppIcon name="redo" />
        </button>
        <span class="divider" aria-hidden="true"></span>
      </div>
      <button
        id="panel-toggle"
        type="button"
        class="iconbtn edit-only"
        aria-controls="side"
        :aria-expanded="panelOpen"
        aria-label="Agent and legend panel"
        title="Agent and legend"
        @click="panelOpen = !panelOpen"
      >
        <AppIcon name="panel" />
        <span v-if="waiting.length" class="badge num" aria-hidden="true">{{ waiting.length }}</span>
      </button>
      <!-- the editor: Download PDF beside Save; the viewer has its own before Edit plan, so the
           primary action stays last (DESIGN.md §9.1) -->
      <a
        v-if="!viewing"
        id="download"
        class="btn btn-secondary topbtn download"
        :href="exportUrl"
        download
        aria-label="Download PDF"
        title="A copy of the PDF with the saved icons drawn on"
        @click="onDownload"
      >
        <AppIcon name="download" :size="16" /><span class="download-label">Download PDF</span>
      </a>
      <button
        id="save"
        type="button"
        class="btn btn-primary edit-only"
        aria-keyshortcuts="Control+S"
        title="Save · Ctrl+S"
        :disabled="saving.saving.value || (!unsaved && !saving.failed.value && !waiting.length)"
        @click="requestSave"
      >
        <!-- while saving the status beside the title says "Saving…"; the button just waits -->
        <span class="save-label">Save plan</span><span class="save-short">Save</span>
      </button>
    </template>

    <template v-if="plan">
      <EditorPalette
        v-model:page="page"
        v-model:armed="armed"
        :pdf="pdf"
        :page-count="pageCount"
        :icon-counts="iconCounts"
        :suggested-counts="suggestedCounts"
        :types-in-use="typesInUse"
        @shortcuts="showKeys = true"
        @place-centre="placeAtCentre"
      />
      <EditorCanvas
        ref="canvas"
        v-model:page="page"
        v-model:zoom="zoom"
        v-model:selected="selected"
        v-model:armed="armed"
        :pdf="pdf"
        :pdf-error="pdfError"
        :page-count="pageCount"
        :icons="pageIcons"
        :editable="editing"
        :viewing="viewing"
        :compact="phone"
        :linked="linked"
        :rooms="here.rooms"
        @retry="openDocument"
        @place="place"
        @move="move"
        @remove="remove"
        @accept="(key) => accept([key])"
        @reject="(key) => reject([key])"
      />
      <EditorSide
        v-model:tab="tab"
        v-model:page="page"
        :icons="history.icons.value"
        :page-count="pageCount"
        :pdf="pdf"
        :icon-counts="iconCounts"
        :viewing="viewing"
        :plan-id="id"
        :page-text="here"
        @close="panelOpen = false"
        @suggest="suggest"
        @accept="accept"
        @reject="reject"
        @link="linked = $event"
        @select="showSuggestion"
      />
      <KeyboardSheet v-model:open="showKeys" />

      <!-- under Save: "Plan saved", or why it didn't save -->
      <div v-if="justSaved" class="confirm edit-only" role="status">
        <AppIcon name="check" class="saved-icon" />
        <span
          ><strong>Plan saved</strong> · <span class="num">{{ savedSummary }}</span></span
        >
        <RouterLink class="btn btn-quiet btn-sm" to="/">Back to plans</RouterLink>
      </div>
      <div v-else-if="saving.failed.value" class="confirm confirm-failed edit-only" role="alert">
        <AppIcon name="alert" class="danger-icon" />
        <span>{{ saving.failed.value }}</span>
        <button type="button" class="btn btn-secondary btn-sm" @click="save">Try again</button>
        <button
          type="button"
          class="iconbtn iconbtn-sm"
          aria-label="Hide this note (Not saved stays beside the title)"
          @click="saving.failed.value = ''"
        >
          <AppIcon name="close" :size="16" />
        </button>
      </div>

      <AppDialog v-model:open="askingSave" title="Save plan">
        <p>
          {{ count(waiting.length, 'suggestion') }}
          {{ waiting.length === 1 ? 'hasn’t' : 'haven’t' }} been accepted. If you save now,
          {{ waiting.length === 1 ? 'it won’t' : 'they won’t' }} be part of the plan.
        </p>
        <ul class="waiting-list">
          <li v-for="icon in waiting" :key="icon.key">
            {{ ICON_TYPES[icon.icon_type].label }} · {{ where(icon) }} · page
            {{ icon.page_number }}
          </li>
        </ul>
        <template #footer="{ close }">
          <button type="button" class="btn btn-quiet left" @click="close">Cancel</button>
          <button
            type="button"
            class="btn btn-secondary"
            :disabled="saving.saving.value || !unsaved"
            @click="saveWithout"
          >
            Save without {{ waiting.length === 1 ? 'it' : 'them' }}
          </button>
          <button
            type="button"
            class="btn btn-primary"
            autofocus
            :disabled="saving.saving.value"
            @click="acceptAllAndSave"
          >
            Accept all and save
          </button>
        </template>
      </AppDialog>

      <AppDialog v-model:open="askingDownload" title="Download PDF">
        <p>The PDF has the icons as they were last saved. Your changes since then aren’t in it.</p>
        <template #footer="{ close }">
          <button type="button" class="btn btn-quiet left" @click="close">Cancel</button>
          <button type="button" class="btn btn-secondary" @click="downloadSaved">
            Download the saved plan
          </button>
          <button
            type="button"
            class="btn btn-primary"
            autofocus
            :disabled="saving.saving.value"
            @click="saveAndDownload"
          >
            Save and download
          </button>
        </template>
      </AppDialog>

      <AppDialog v-model:open="asking" title="Leave without saving?" alert>
        <p v-if="unsaved">
          You’ve changed “{{ saving.name.value }}” {{ saving.since.value }}. If you leave now, those
          changes are lost.
        </p>
        <p v-if="waiting.length">
          {{ count(waiting.length, 'suggestion') }} from the agent
          {{ waiting.length === 1 ? 'hasn’t' : 'haven’t' }} been accepted, and
          {{ waiting.length === 1 ? 'it' : 'they' }} will be gone too.
        </p>
        <template #footer="{ close }">
          <button type="button" class="btn btn-quiet left" autofocus @click="close">Stay</button>
          <button
            type="button"
            class="btn btn-secondary"
            :disabled="saving.saving.value"
            @click="leave"
          >
            Leave without saving
          </button>
          <button
            v-if="unsaved"
            type="button"
            class="btn btn-primary"
            :disabled="saving.saving.value"
            @click="saveAndLeave"
          >
            Save and leave
          </button>
        </template>
      </AppDialog>
    </template>

    <!-- loading: the real layout with grey bars, not a spinner (DESIGN.md §9.4) -->
    <template v-else-if="!error">
      <aside class="panel palette" aria-hidden="true">
        <span v-for="n in 6" :key="n" class="skeleton row-bar"></span>
      </aside>
      <main class="canvas" aria-busy="true">
        <div class="stage"><div class="page-loading" role="status">Opening the plan…</div></div>
      </main>
    </template>

    <main v-else class="panel failed">
      <div class="state" role="alert">
        <h2>This plan didn’t open</h2>
        <p>{{ error }}</p>
        <div class="actions">
          <button v-if="!gone" type="button" class="btn btn-primary" @click="load">
            Try again
          </button>
          <RouterLink class="btn" :class="gone ? 'btn-primary' : 'btn-secondary'" to="/">
            Back to plans
          </RouterLink>
        </div>
      </div>
    </main>
  </AppShell>
</template>

<style scoped>
.waiting-list {
  margin: var(--s-2) 0 0;
  padding-left: var(--s-4);
  color: var(--muted);
}
.title-bar {
  display: inline-block;
  width: 180px;
  height: 20px;
  vertical-align: middle;
}
.row-bar {
  display: block;
  height: 28px;
  margin: 0 var(--s-2) var(--s-3);
}
.failed {
  grid-column: 1 / -1;
}
#save {
  margin-left: var(--s-1);
}
.saved-icon {
  flex: none;
  color: var(--ok-ink);
}
.danger-icon {
  flex: none;
  color: var(--danger);
}
</style>
