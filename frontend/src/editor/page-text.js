import { reactive } from 'vue'
import { fetchLabels } from '@/api/plans'

// The text printed on each page of the open plan (GET /api/plans/:id/pages/:page/labels), loaded
// once per page and shared: the Agent tab lists its rooms, and the readout names the room near
// the selected icon.
//
//   const pageText = usePageText(() => planId)
//   pageText.load(1)
//   pageText.of(1)  // { state: 'loading' | 'ready' | 'failed', labels: [...], rooms: [...] }
//
// `labels` is all the text the agent reads; `rooms` are the ones that name rooms (the server
// leaves out the title block).
export function usePageText(planId) {
  const pages = reactive({})

  async function load(number) {
    const known = pages[number]?.state
    if (known === 'ready' || known === 'loading') return
    pages[number] = { state: 'loading', labels: [], rooms: [] }
    try {
      pages[number] = { state: 'ready', ...(await fetchLabels(planId(), number)) }
    } catch {
      pages[number] = { state: 'failed', labels: [], rooms: [] } // a later load tries again
    }
  }

  const of = (number) => pages[number] ?? { state: 'loading', labels: [], rooms: [] }
  return { load, of }
}

// How far (in percent of the page) a room's label may be from an icon and still name it.
export const NEAR = 15

// The room whose label is nearest to a point, or null when none is within NEAR. We know where
// each room's *label* is, not where its walls are, so this is "near KITCHEN", not "in KITCHEN".
export function roomNear(rooms, x, y) {
  let best = null
  let bestDistance = NEAR
  for (const room of rooms) {
    const distance = Math.hypot(room.x - x, room.y - y)
    if (distance <= bestDistance) [best, bestDistance] = [room.text, distance]
  }
  return best
}
