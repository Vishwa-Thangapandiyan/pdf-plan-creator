import { computed, shallowRef } from 'vue'

// The plan's icons while it is being edited, with their history, so every change can be undone.
// Each change makes a new list rather than editing the old one, so the history is just the
// earlier lists: undo steps back to the previous one, redo forward again. Nothing is saved to the
// server here; Save (Step 4) sends `icons` to PUT /api/plans/:id.
//
// An icon is { key, page_number, icon_type, position_x, position_y }: the API's fields, plus a
// `key` that names it on screen (icons not saved yet have no database id).

let made = 0
const newKey = () => `new-${++made}`

export function useIconHistory() {
  const icons = shallowRef([])
  const past = shallowRef([]) // earlier lists, oldest first
  const future = shallowRef([]) // lists undone, the next redo first

  function change(next) {
    past.value = [...past.value, icons.value]
    future.value = []
    icons.value = next
  }

  return {
    icons,
    canUndo: computed(() => past.value.length > 0),
    canRedo: computed(() => future.value.length > 0),

    /** Starts over from the icons as loaded from the API, with no history. */
    reset(saved) {
      icons.value = saved.map(({ id, page_number, icon_type, position_x, position_y }) => ({
        key: `saved-${id}`,
        page_number,
        icon_type,
        position_x,
        position_y,
      }))
      past.value = []
      future.value = []
    },

    /** Adds an icon; returns its key. */
    add({ page_number, icon_type, position_x, position_y }) {
      const key = newKey()
      change([...icons.value, { key, page_number, icon_type, position_x, position_y }])
      return key
    },

    /** Moves an icon to { x, y } percent. Dropping it where it was is not a change. */
    move(key, { x, y }) {
      const icon = icons.value.find((i) => i.key === key)
      if (!icon || (icon.position_x === x && icon.position_y === y)) return
      change(icons.value.map((i) => (i.key === key ? { ...i, position_x: x, position_y: y } : i)))
    },

    remove(key) {
      if (!icons.value.some((i) => i.key === key)) return
      change(icons.value.filter((i) => i.key !== key))
    },

    undo() {
      if (!past.value.length) return
      future.value = [icons.value, ...future.value]
      icons.value = past.value.at(-1)
      past.value = past.value.slice(0, -1)
    },

    redo() {
      if (!future.value.length) return
      past.value = [...past.value, icons.value]
      icons.value = future.value[0]
      future.value = future.value.slice(1)
    },
  }
}
