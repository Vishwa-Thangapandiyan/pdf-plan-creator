<script setup>
import { computed, nextTick, onBeforeUnmount, ref, useTemplateRef, watch } from 'vue'
import AppIcon from '@/components/AppIcon.vue'
import IconTile from '@/components/IconTile.vue'
import { askAgent } from '@/api/plans'
import { ICON_TYPES, addIconTypes } from '@/icon-types'
import { count } from '@/format'
import { where } from '@/editor/icon-history'

// The Agent tab (docs/design/prototypes/editor/, states agent-empty, agent-thinking, ask,
// agent-error, agent-scanned and the review). You type an instruction; the API runs the agent
// (POST /api/plans/:id/agent), which starts from the page on screen and can look at every other
// page (issue #21). Its suggested icons join the plan as *suggestions*: dashed on the plan,
// listed here with Accept and Reject. Nothing is saved until they are accepted and the plan is
// saved.
//
// The panel keeps one exchange for the whole plan (you said, the agent answered), so it stays
// when the page changes, as it does when the agent's icons land on another page. The editor owns
// the icons: this panel emits `suggest` with the agent's icons, and `accept` / `reject` with keys.
const { planId, page, pageCount, text, suggestions } = defineProps({
  planId: { type: [String, Number], required: true },
  page: { type: Number, required: true }, // the page on screen
  pageCount: { type: Number, required: true },
  // what the agent can read on this page: { state, labels, rooms } (editor/page-text.js)
  text: { type: Object, required: true },
  suggestions: { type: Array, required: true }, // suggested icons on every page, not decided yet
})
const emit = defineEmits(['suggest', 'accept', 'reject', 'link', 'select'])

// ---- what the agent can read on this page ----
// no room labels: a scan, or a page whose only text is its title block
const scanned = computed(() => text.state === 'ready' && text.rooms.length === 0)

// "the plan", "both pages", "all 3 pages": what the agent reads
const reads = computed(() =>
  pageCount === 1 ? 'the plan' : pageCount === 2 ? 'both pages' : `all ${pageCount} pages`,
)

// ---- the exchange ----
// { said, instruction, followUp, state: 'thinking' | 'done' | 'ask' | 'error' | 'stopped',
//   reply, question, answers, placed, error, stoppedAtLimit, turnLimit }
const turn = ref(null)
const draft = ref('')
const box = useTemplateRef('box')
let controller = null // the AbortController of the request running now

async function send(said = draft.value.trim(), retrying = null) {
  if (!said || turn.value?.state === 'thinking') return
  const earlier = turn.value
  // Answering the agent's question: the agent remembers nothing between requests, so the answer
  // goes with the first instruction, the question, and the icons it already suggested (so it
  // doesn't suggest them twice).
  const { instruction, followUp } =
    retrying ??
    (earlier?.state === 'ask'
      ? {
          instruction: earlier.instruction,
          followUp: { question: earlier.question, answer: said, placed: earlier.placed },
        }
      : { instruction: said, followUp: null })
  const sent = { said, instruction, followUp }
  turn.value = { ...sent, state: 'thinking' }
  draft.value = ''
  decided.value = '' // the note about the last decision belongs to the last exchange
  const mine = (controller = new AbortController())
  try {
    const answer = await askAgent(planId, { page, instruction, followUp }, { signal: mine.signal })
    // icon types it made (#29) join the palette before their suggestions are drawn
    const made = answer.new_icon_types ?? []
    addIconTypes(made)
    const icons = answer.suggestions ?? []
    if (icons.length) emit('suggest', icons)
    turn.value = {
      ...sent,
      state: answer.question ? 'ask' : 'done',
      reply: answer.reply,
      question: answer.question,
      answers: answer.answers ?? [],
      // everything suggested for this instruction so far, for the next follow-up
      placed: [
        ...(followUp?.placed ?? []),
        ...icons.map(({ icon_type, room }) => ({ icon_type, room })),
      ],
      icons,
      stoppedAtLimit: answer.stopped_at_limit,
      turnLimit: answer.turn_limit,
      made: made.map((type) => type.label),
    }
  } catch (err) {
    turn.value = { ...sent, state: err.cancelled ? 'stopped' : 'error', error: err.message }
    // Stopped or failed: give back what was typed, so it can be changed or sent again
    if (!draft.value.trim()) draft.value = said
  } finally {
    if (controller === mine) controller = null
  }
}
function stop() {
  controller?.abort()
}
function retry() {
  const { said, instruction, followUp } = turn.value
  send(said, { instruction, followUp })
}
onBeforeUnmount(() => controller?.abort())

// Enter sends; Shift+Enter starts a new line
function onKey(event) {
  if (event.key === 'Enter' && !event.shiftKey && !event.isComposing) {
    event.preventDefault()
    send()
  }
}
// A label clicked joins the instruction, so rooms are named the way the plan writes them.
async function addLabel(label) {
  draft.value = draft.value.trim() ? `${draft.value.trimEnd()} ${label}` : label
  await nextTick()
  box.value?.focus()
}

// ---- what happened, in the app's own words ----
// "2 fire extinguishers", "1 TV", "3 icons"
const what = (list) => {
  const types = new Set(list.map((icon) => icon.icon_type))
  if (types.size !== 1) return count(list.length, 'icon')
  // an icon type of your own may have been removed since (#29): its key still names it
  const label = ICON_TYPES[list[0].icon_type]?.label ?? list[0].icon_type
  const name = label === label.toUpperCase() ? label : label.toLowerCase() // "TV" stays "TV"
  return count(list.length, name)
}
// "1 TV on page 3", "2 icons on page 1 and 1 sofa on page 2": page by page, in page order
const onPages = (list) =>
  [...new Set(list.map((icon) => icon.page_number))]
    .sort((a, b) => a - b)
    .map((n) => `${what(list.filter((icon) => icon.page_number === n))} on page ${n}`)
    .join(' and ')
// "Piano is a new icon type, in Your icon types." Said whether or not it was used, because the
// type stays in the palette either way.
const madeNote = computed(() => {
  const made = turn.value?.made ?? []
  if (!made.length) return ''
  const names = made.length === 1 ? made[0] : `${made.slice(0, -1).join(', ')} and ${made.at(-1)}`
  return `${names} ${made.length === 1 ? 'is a new icon type' : 'are new icon types'}, in Your icon types.`
})
// The confirmation doesn't depend on the model's sentence, which can be missing or wrong.
const confirmation = computed(() =>
  turn.value?.icons?.length ? `Suggested ${onPages(turn.value.icons)}.` : '',
)
// A row says where its icon is; one on another page says which: "KITCHEN · page 1".
const rowWhere = (icon) => {
  const spot = where(icon) || 'where you moved it'
  return icon.page_number === page ? spot : `${spot} · page ${icon.page_number}`
}

// ---- deciding ----
const decided = ref('') // "Accepted 2 fire extinguishers on page 1."
// Undo brings suggestions back: the note about what was just decided is no longer true.
watch(
  () => suggestions.length,
  (now, before) => now > before && (decided.value = ''),
)
function decide(act, list) {
  if (!list.length) return
  const keys = list.map((icon) => icon.key)
  emit(act, keys)
  emit('link', null)
  decided.value =
    act === 'accept'
      ? `Accepted ${onPages(list)}. Undo puts ${list.length > 1 ? 'them' : 'it'} back as ${list.length > 1 ? 'suggestions' : 'a suggestion'}.`
      : `Rejected ${what(list)}. Undo brings ${list.length > 1 ? 'them' : 'it'} back.`
}
const both = computed(() => (suggestions.length === 2 ? 'both' : `all ${suggestions.length}`))
const thinking = computed(() => turn.value?.state === 'thinking')
</script>

<template>
  <div class="agent">
    <div class="thread" aria-live="polite">
      <p class="scope">
        The agent reads {{ reads }} and suggests icons. Nothing joins the plan until you accept it.
      </p>

      <!-- before anything is asked: what the agent can read on the page on screen -->
      <div v-if="!turn" class="turn">
        <p v-if="scanned" class="note">
          <AppIcon name="alert" :size="16" />
          <span>
            Page {{ page }} has no room labels the agent can read (it may be a scan), so it reads
            the drawing only. It may miss small rooms: check each suggestion before you accept it.
          </span>
        </p>
        <template v-else-if="text.state === 'ready'">
          <p class="sub">Room labels the agent can read on page {{ page }}</p>
          <ul class="labels">
            <li v-for="label in text.rooms" :key="`${label.text}-${label.x}-${label.y}`">
              <button type="button" @click="addLabel(label.text)">{{ label.text }}</button>
            </li>
          </ul>
          <p class="help after">
            Name a room the way it’s written on the plan. Click a label to add it to your
            instruction.
          </p>
        </template>
        <p v-else-if="text.state === 'failed'" class="help">
          The room labels on this page couldn’t be read. You can still ask the agent.
        </p>
        <p v-else class="help">Reading the room labels on page {{ page }}…</p>
      </div>

      <template v-else>
        <div class="turn turn-you">
          <p class="who">You</p>
          <p>{{ turn.said }}</p>
        </div>

        <div class="turn">
          <p class="who">Agent</p>

          <template v-if="turn.state === 'thinking'">
            <ol class="steps" role="status">
              <li class="done">
                <AppIcon name="check" :size="16" />
                <template v-if="scanned"
                  >Page {{ page }} has no room labels: reading the drawing</template
                >
                <template v-else-if="text.state === 'ready'"
                  >Read {{ count(text.rooms.length, 'room label') }} on page {{ page }}</template
                >
                <template v-else>Read page {{ page }}</template>
              </li>
              <li v-if="pageCount > 1" class="done">
                <AppIcon name="check" :size="16" />Read the room labels on the other pages
              </li>
              <li class="now">Choosing where each icon goes…</li>
            </ol>
            <div class="decide">
              <button type="button" class="btn btn-quiet btn-sm" @click="stop">
                <AppIcon name="stop" :size="16" />Stop
              </button>
            </div>
          </template>

          <p v-else-if="turn.state === 'error'" class="note note-error" role="alert">
            <AppIcon name="alert" :size="16" />
            <span>{{ turn.error }} Nothing was suggested; your plan hasn’t changed.</span>
            <button type="button" class="btn btn-secondary btn-sm" @click="retry">Try again</button>
          </p>

          <p v-else-if="turn.state === 'stopped'" class="help">
            Stopped. Nothing was suggested; your plan hasn’t changed.
          </p>

          <template v-else-if="turn.state === 'ask'">
            <p v-if="confirmation">{{ confirmation }}</p>
            <p v-if="madeNote" class="help">{{ madeNote }}</p>
            <p>{{ turn.question }}</p>
            <div v-if="turn.answers.length" class="decide">
              <button
                v-for="answer in turn.answers"
                :key="answer"
                type="button"
                class="btn btn-secondary btn-sm"
                @click="send(answer)"
              >
                {{ answer }}
              </button>
            </div>
            <p class="help after">
              {{
                turn.answers.length
                  ? 'Pick an answer, or type your own below.'
                  : 'Answer below, and the agent tries again.'
              }}
            </p>
          </template>

          <template v-else>
            <p v-if="confirmation">{{ confirmation }}</p>
            <p v-else>The agent didn’t suggest any icons.</p>
            <p v-if="madeNote" class="help">{{ madeNote }}</p>
            <!-- the model's own sentence only when the app has nothing to confirm: beside a
                 confirmation it repeats it, and says "placed" for icons that are only suggested -->
            <p v-if="turn.reply && !confirmation" class="reply">{{ turn.reply }}</p>
            <p v-if="turn.stoppedAtLimit" class="note">
              <AppIcon name="alert" :size="16" />
              <span>
                The agent stopped after {{ turn.turnLimit ?? 5 }} rounds without finishing. Check
                its suggestions, or ask again with fewer icons at once.
              </span>
            </p>
          </template>

          <ul v-if="suggestions.length" class="listbox" aria-label="Suggestions to review">
            <li
              v-for="icon in suggestions"
              :key="icon.key"
              @mouseenter="emit('link', icon.key)"
              @mouseleave="emit('link', null)"
            >
              <IconTile
                :type="icon.icon_type"
                :size="ICON_TYPES[icon.icon_type].kind === 'ink' ? 14 : 16"
              />
              <button type="button" class="row-name" @click="emit('select', icon.key)">
                <strong>{{ ICON_TYPES[icon.icon_type].label }}</strong>
                <small>{{ rowWhere(icon) }}</small>
              </button>
              <span class="row-acts">
                <button
                  type="button"
                  class="iconbtn iconbtn-sm"
                  :aria-label="`Accept ${ICON_TYPES[icon.icon_type].label}, ${rowWhere(icon)}`"
                  @click="decide('accept', [icon])"
                >
                  <AppIcon name="check" />
                </button>
                <button
                  type="button"
                  class="iconbtn iconbtn-sm"
                  :aria-label="`Reject ${ICON_TYPES[icon.icon_type].label}, ${rowWhere(icon)}`"
                  @click="decide('reject', [icon])"
                >
                  <AppIcon name="close" />
                </button>
              </span>
            </li>
          </ul>
          <div v-if="suggestions.length > 1" class="decide">
            <button
              type="button"
              class="btn btn-secondary btn-sm"
              @click="decide('accept', suggestions)"
            >
              Accept {{ both }}
            </button>
            <button
              type="button"
              class="btn btn-quiet btn-sm"
              @click="decide('reject', suggestions)"
            >
              Reject {{ both }}
            </button>
          </div>
          <p v-if="decided" class="note" role="status">
            <AppIcon name="check" :size="16" class="ok" />
            <span>{{ decided }}</span>
          </p>
        </div>
      </template>
    </div>

    <form class="composer" @submit.prevent="send()">
      <label class="sr" for="instruction">Instruction for the agent</label>
      <textarea
        id="instruction"
        ref="box"
        v-model="draft"
        class="input"
        name="instruction"
        autocomplete="off"
        rows="1"
        maxlength="500"
        :placeholder="turn?.state === 'ask' ? 'Your answer…' : 'Put first aid in the utility room…'"
        :disabled="thinking"
        @keydown="onKey"
      ></textarea>
      <button class="btn btn-secondary" type="submit" :disabled="thinking || !draft.trim()">
        Send
      </button>
    </form>
  </div>
</template>

<style scoped>
.agent {
  display: flex;
  flex-direction: column;
  flex: 1 1 auto;
  min-height: 0;
}
.after {
  margin-top: var(--s-2);
}
.reply {
  color: var(--muted); /* the model's own words, under the app's confirmation */
}
.row-name {
  min-width: 0; /* a long room label wraps instead of pushing Accept and Reject out */
  overflow-wrap: anywhere;
  border: 0;
  padding: 0;
  background: none;
  text-align: left;
  color: inherit;
  cursor: pointer;
}
.row-acts {
  display: flex;
  gap: var(--s-2); /* apart enough that a finger on a tablet hits the one it means */
}
.note svg {
  flex: none; /* a long sentence beside it mustn't squeeze the icon */
}
.ok {
  color: var(--ok-ink);
}
</style>
