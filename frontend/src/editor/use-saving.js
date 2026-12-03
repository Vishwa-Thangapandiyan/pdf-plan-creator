import { computed, ref, shallowRef } from 'vue'
import { savePlan } from '@/api/plans'
import { atOrOn } from '@/format'

// Saving the plan being edited: its name and all its icons, in one PUT that replaces the stored
// icons (so saving twice never duplicates them). Nothing is saved until Save is pressed.
//
// "Unsaved" means the plan's icons aren't the ones last saved, or the name changed. Suggested
// icons the agent made don't count: they aren't part of the plan until accepted, and Save leaves
// them out. Undoing back to the saved icons counts as saved again.
export function useSaving({ planId, history }) {
  const name = ref('') // the name as edited (renamed in the top bar)
  const savedName = ref('')
  const savedIcons = shallowRef(null) // the icon list as last saved
  const saving = ref(false)
  const failed = ref('') // the sentence saying the last save failed, and why
  const savedAt = ref(null) // when this visit last saved (a Date)
  const lastSaved = ref(null) // when the plan was last saved at all (ISO), for the leave dialog
  const created = ref(null) // when the plan was made (ISO): a plan never saved since says so

  const unsaved = computed(
    () => !samePlan(history.icons.value, savedIcons.value) || name.value !== savedName.value,
  )
  /** What the status beside the title says: unsaved, saving, saved, failed, or nothing. */
  const status = computed(() => {
    if (saving.value) return 'saving'
    if (failed.value) return 'failed'
    if (unsaved.value) return 'unsaved'
    return savedAt.value ? 'saved' : null
  })

  /** Starts from a plan as loaded: everything counts as saved. Call after history.reset(). */
  function reset(plan) {
    name.value = savedName.value = plan.name
    savedIcons.value = history.icons.value
    failed.value = ''
    savedAt.value = null
    lastSaved.value = plan.updated_at
    created.value = plan.created_at
  }

  /** Saves the name and icons as they are now. Returns true when it worked. */
  async function save() {
    if (saving.value) return false
    const icons = history.icons.value
    const sentName = name.value
    saving.value = true
    failed.value = ''
    try {
      const saved = await savePlan(planId(), { name: sentName, icons })
      savedIcons.value = icons
      savedName.value = sentName
      savedAt.value = new Date()
      lastSaved.value = saved.updated_at
      return true
    } catch (err) {
      failed.value =
        err.status === 0
          ? 'Couldn’t save: the server didn’t answer. Your changes are still here.'
          : `Couldn’t save. ${err.message} Your changes are still here.`
      return false
    } finally {
      saving.value = false
    }
  }

  /** "since it was saved at 11:05", "since it was saved on 27 Nov 2026", "since it was created" */
  const since = computed(() => {
    if (!savedAt.value && lastSaved.value === created.value) return 'since it was created'
    const at = savedAt.value?.toISOString() ?? lastSaved.value
    return at ? `since it was saved ${atOrOn(at)}` : ''
  })

  return { name, unsaved, status, saving, failed, savedAt, lastSaved, since, reset, save }
}

// The same accepted icons, in the same places? Every edit makes a new list, so the same list
// object means nothing changed; otherwise compare the accepted icons one by one.
function samePlan(a, b) {
  if (a === b) return true
  if (!a || !b) return false
  const placed = (list) => list.filter((icon) => !icon.suggested)
  const [x, y] = [placed(a), placed(b)]
  return (
    x.length === y.length &&
    x.every(
      (icon, i) =>
        icon.key === y[i].key &&
        icon.icon_type === y[i].icon_type &&
        icon.page_number === y[i].page_number &&
        icon.position_x === y[i].position_x &&
        icon.position_y === y[i].position_y,
    )
  )
}
