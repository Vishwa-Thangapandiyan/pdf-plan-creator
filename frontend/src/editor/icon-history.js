import { computed, shallowRef } from 'vue'

// The plan's icons while it is being edited, with their history, so every change can be undone.
// Each change makes a new list rather than editing the old one, so the history is just the
// earlier lists: undo steps back to the previous one, redo forward again. Nothing is saved to the
// server here; Save (Step 4) sends `icons` to PUT /api/plans/:id.
//
// An icon is { key, page_number, icon_type, position_x, position_y }: the API's fields, plus a
// `key` that names it on screen (icons not saved yet have no database id). A suggested icon, from
// the agent, also has `suggested: true` and the `room` it was put in, until it is accepted. Each
// reply, accept or reject is one change, so one undo takes back a whole reply.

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
    /** Every icon type in the list now or in any list Undo or Redo can bring back (#29). */
    typesKept: computed(
      () =>
        new Set(
          [icons.value, ...past.value, ...future.value].flatMap((list) =>
            list.map((icon) => icon.icon_type),
          ),
        ),
    ),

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
      // A moved icon is wherever the person put it: the agent's room and "at the entrance" no
      // longer describe it, so they go (the readout still names the nearest room label).
      const moved = { position_x: x, position_y: y, room: null, location: null }
      change(icons.value.map((i) => (i.key === key ? { ...i, ...moved } : i)))
    },

    remove(key) {
      if (!icons.value.some((i) => i.key === key)) return
      change(icons.value.filter((i) => i.key !== key))
    },

    /** Adds the agent's suggested icons, as one change; returns their keys. */
    suggest(list) {
      const added = list.map(
        ({ page_number, icon_type, position_x, position_y, room, location }) => ({
          key: newKey(),
          page_number,
          icon_type,
          position_x,
          position_y,
          suggested: true,
          room: room ?? null,
          location: location ?? null, // where in the room, in the agent's words ("at the entrance")
        }),
      )
      if (added.length) change([...icons.value, ...added])
      return added.map((icon) => icon.key)
    },

    /** Accepts suggested icons: they become ordinary icons of the plan (one change). */
    accept(keys) {
      const chosen = new Set(keys)
      if (!icons.value.some((i) => i.suggested && chosen.has(i.key))) return
      change(icons.value.map((i) => (i.suggested && chosen.has(i.key) ? accepted(i) : i)))
    },

    /** Removes several icons at once, e.g. rejected suggestions (one change). */
    removeAll(keys) {
      const chosen = new Set(keys)
      if (!icons.value.some((i) => chosen.has(i.key))) return
      change(icons.value.filter((i) => !chosen.has(i.key)))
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

// An accepted suggestion keeps where it is and what it is, and stops being a suggestion.
const accepted = ({ key, page_number, icon_type, position_x, position_y }) => ({
  key,
  page_number,
  icon_type,
  position_x,
  position_y,
})

/** Where a suggestion goes, in words: "KITCHEN · at the entrance", or the room alone. */
export const where = ({ room, location }) => [room, location].filter(Boolean).join(' · ')
