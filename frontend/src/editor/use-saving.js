import { computed, ref, shallowRef } from 'vue'
import { savePlan } from '@/api/plans'

// Saving the plan being edited: its name and all its icons, in one PUT that replaces the stored
// icons (so saving twice never duplicates them). Nothing is saved until Save is pressed.
//
// "Unsaved" means the icon list isn't the one last saved, or the name changed. Every edit makes a
// new list (icon-history.js), so comparing lists is enough, and undoing back to the saved list
// counts as saved again.
export function useSaving({ planId, history }) {
  const name = ref('') // the name as edited (renamed in the top bar)
  const savedName = ref('')
  const savedIcons = shallowRef(null) // the icon list as last saved
  const saving = ref(false)
  const failed = ref('') // why the last save failed, as a sentence
  const savedAt = ref(null) // when this visit last saved (a Date)
  const lastSaved = ref(null) // when the plan was last saved at all (ISO), for the leave dialog

  const unsaved = computed(
    () => history.icons.value !== savedIcons.value || name.value !== savedName.value,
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
      failed.value = err.message
      return false
    } finally {
      saving.value = false
    }
  }

  return { name, unsaved, status, saving, failed, savedAt, lastSaved, reset, save }
}
