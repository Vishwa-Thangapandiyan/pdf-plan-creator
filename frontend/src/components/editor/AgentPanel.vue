<script setup>
import { computed, nextTick, onBeforeUnmount, reactive, ref, useTemplateRef, watch } from 'vue'
import AppIcon from '@/components/AppIcon.vue'
import IconTile from '@/components/IconTile.vue'
import { askAgent, fetchLabels } from '@/api/plans'
import { ICON_TYPES } from '@/icon-types'
import { count } from '@/format'

// The Agent tab (docs/design/prototypes/editor/, states agent-empty, agent-thinking, ask,
// agent-error, agent-scanned and the review). You type an instruction for the page on screen; the
// API runs the agent (POST /api/plans/:id/agent) and its suggested icons join the plan as
// *suggestions*: dashed on the plan, listed here with Accept and Reject. Nothing is saved until
// they are accepted and the plan is saved.
//
// Each page keeps its own last exchange (you said, the agent answered), so moving between pages
// and back shows where you were. The editor owns the icons: this panel emits `suggest` with the
// agent's icons, and `accept` / `reject` with keys.
const {
  planId,
  page,
  suggestions,
  waitingElsewhere = 0,
} = defineProps({
  planId: { type: [String, Number], required: true },
  page: { type: Number, required: true },
  suggestions: { type: Array, required: true }, // suggested icons on this page, not decided yet
  waitingElsewhere: Number, // suggestions waiting on other pages
})
const emit = defineEmits(['suggest', 'accept', 'reject', 'link', 'select'])

// ---- what the agent can read on each page ----
// page → { state: 'loading' | 'ready' | 'failed', labels, rooms }. `labels` is all the text the
// agent reads; `rooms` are the labels it can place icons in (the API leaves out the title block).
const pages = reactive({})
async function loadLabels(number) {
  if (pages[number]?.state === 'ready' || pages[number]?.state === 'loading') return
  pages[number] = { state: 'loading', labels: [], rooms: [] }
  try {
    pages[number] = { state: 'ready', ...(await fetchLabels(planId, number)) }
  } catch {
    pages[number] = { state: 'failed', labels: [], rooms: [] }
  }
}
watch(() => page, loadLabels, { immediate: true })
const here = computed(() => pages[page] ?? { state: 'loading', labels: [], rooms: [] })
// no room labels: a scan, or a page whose only text is its title block
const scanned = computed(() => here.value.state === 'ready' && here.value.rooms.length === 0)

// ---- the exchange on each page ----
// { said, instruction, followUp, state: 'thinking' | 'done' | 'ask' | 'error' | 'stopped',
//   reply, question, answers, placed, error, stoppedAtLimit, turnLimit }
const turns = reactive({})
const turn = computed(() => turns[page] ?? null)
const draft = ref('')
const box = useTemplateRef('box')
const controllers = {} // page → the AbortController of the request running there

async function send(said = draft.value.trim(), retrying = null) {
  if (!said || turn.value?.state === 'thinking') return
  const number = page
  const earlier = turns[number]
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
  turns[number] = { ...sent, state: 'thinking' }
  draft.value = ''
  const controller = (controllers[number] = new AbortController())
  try {
    const answer = await askAgent(
      planId,
      { page: number, instruction, followUp },
      { signal: controller.signal },
    )
    const icons = answer.suggestions ?? []
    if (icons.length) emit('suggest', icons)
    turns[number] = {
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
    }
  } catch (err) {
    turns[number] = { ...sent, state: err.cancelled ? 'stopped' : 'error', error: err.message }
  } finally {
    if (controllers[number] === controller) delete controllers[number]
  }
}
function stop() {
  controllers[page]?.abort() // only this page's request
}
function retry() {
  const { said, instruction, followUp } = turn.value
  send(said, { instruction, followUp })
}
onBeforeUnmount(() => Object.values(controllers).forEach((controller) => controller.abort()))

// Enter sends; Shift+Enter starts a new line
function onKey(event) {
  if (event.key === 'Enter' && !event.shiftKey && !event.isComposing) {
    event.preventDefault()
    send()
  }
}
// A label clicked joins the instruction, so rooms are named the way the plan writes them.
async function addLabel(text) {
  draft.value = draft.value.trim() ? `${draft.value.trimEnd()} ${text}` : text
  await nextTick()
  box.value?.focus()
}

// ---- what happened, in the app's own words ----
// "2 fire extinguishers", "1 TV", "3 icons"
const what = (list) => {
  const types = new Set(list.map((icon) => icon.icon_type))
  if (types.size !== 1) return count(list.length, 'icon')
  const label = ICON_TYPES[list[0].icon_type].label
  const name = label === label.toUpperCase() ? label : label.toLowerCase() // "TV" stays "TV"
  return count(list.length, name)
}
// The confirmation doesn't depend on the model's sentence, which can be missing or wrong.
const confirmation = computed(() =>
  turn.value?.icons?.length ? `Suggested ${what(turn.value.icons)} on page ${page}.` : '',
)

// ---- deciding ----
const decided = ref('') // "Accepted 2 fire extinguishers on page 1."
watch(
  () => page,
  () => (decided.value = ''),
)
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
      ? `Accepted ${what(list)} on page ${page}. Undo puts ${list.length > 1 ? 'them' : 'it'} back as ${list.length > 1 ? 'suggestions' : 'a suggestion'}.`
      : `Rejected ${what(list)}. Undo brings ${list.length > 1 ? 'them' : 'it'} back.`
}
const both = computed(() => (suggestions.length === 2 ? 'both' : `all ${suggestions.length}`))
const thinking = computed(() => turn.value?.state === 'thinking')
</script>

<template>
  <div class="agent">
    <div class="thread" aria-live="polite">
      <p class="scope">
        The agent reads page {{ page }} and suggests icons. Nothing joins the plan until you accept
        it.
      </p>

      <!-- before anything is asked on this page: what the agent can read -->
      <div v-if="!turn" class="turn">
        <p v-if="scanned" class="note">
          <AppIcon name="alert" :size="16" />
          <span>
            Page {{ page }} has no room labels the agent can read (it may be a scan), so it reads
            the drawing only. It may miss small rooms: check each suggestion before you accept it.
          </span>
        </p>
        <template v-else-if="here.state === 'ready'">
          <p class="sub">Room labels the agent can read on page {{ page }}</p>
          <ul class="labels">
            <li v-for="label in here.rooms" :key="`${label.text}-${label.x}-${label.y}`">
              <button type="button" @click="addLabel(label.text)">{{ label.text }}</button>
            </li>
          </ul>
          <p class="help after">
            Name a room the way it’s written on the plan. Click a label to add it to your
            instruction.
          </p>
        </template>
        <p v-else-if="here.state === 'failed'" class="help">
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
                <template v-else-if="here.state === 'ready'"
                  >Read {{ count(here.labels.length, 'label') }} on page {{ page }}</template
                >
                <template v-else>Read page {{ page }}</template>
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
            <p v-if="turn.reply" class="reply">{{ turn.reply }}</p>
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
                <small>{{ icon.room }}</small>
              </button>
              <span class="row-acts">
                <button
                  type="button"
                  class="iconbtn iconbtn-sm"
                  :aria-label="`Accept ${ICON_TYPES[icon.icon_type].label}, ${icon.room}`"
                  @click="decide('accept', [icon])"
                >
                  <AppIcon name="check" />
                </button>
                <button
                  type="button"
                  class="iconbtn iconbtn-sm"
                  :aria-label="`Reject ${ICON_TYPES[icon.icon_type].label}, ${icon.room}`"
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

      <p v-if="waitingElsewhere" class="help">
        {{ count(waitingElsewhere, 'more suggestion') }} waiting on other pages.
      </p>
    </div>

    <form class="composer" @submit.prevent="send()">
      <label class="sr" for="instruction">Instruction for the agent</label>
      <textarea
        id="instruction"
        ref="box"
        v-model="draft"
        class="input"
        rows="1"
        maxlength="500"
        :placeholder="turn?.state === 'ask' ? 'Your answer' : 'Put first aid in the utility room'"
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
  border: 0;
  padding: 0;
  background: none;
  text-align: left;
  color: inherit;
  cursor: pointer;
}
.row-acts {
  display: flex;
  gap: 2px;
}
.note svg {
  flex: none; /* a long sentence beside it mustn't squeeze the icon */
}
.ok {
  color: var(--ok-ink);
}
</style>
