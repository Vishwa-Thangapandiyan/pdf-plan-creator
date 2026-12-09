// Every test plan in samples/, with each room's box in percent of its page: the answer key
// for the agent eval (#13). One list, so a new plan is added here once.
//   plans[i] = { id, file, pages: [{ number, rooms: [{ name, where?, box: [l, t, r, b] }] }] }
// A drawn plan's boxes come from the same rectangles that drew it (draw.mjs), so the picture
// and the answer key can't disagree.

import { percentBox } from './draw.mjs'
import sample from './sample-2bhk.mjs'
import house from './house-3bhk.mjs'
import duplex from './duplex-3floor.mjs'
import flat from './flat-1bhk-scan.mjs'
import commons from './commons-2bhk.mjs'
import cubicasa from './cubicasa.mjs'

// The main entrance isn't a room, but instructions name it ("parking near the main
// entrance"): its box is the door, the space outside it and the words "MAIN ENTRANCE".
const entranceRoom = ([x, y]) => ({ name: 'MAIN ENTRANCE', x: x - 45, y: y - 50, w: 90, h: 82 })

function fromDrawing(plan) {
  return {
    id: plan.id,
    file: plan.file,
    pages: plan.pages.map((page, i) => ({
      number: i + 1,
      rooms: [...page.rooms, ...(page.entrance ? [entranceRoom(page.entrance)] : [])].map(
        (room) => ({ name: room.name, box: percentBox(room) }),
      ),
    })),
  }
}

export const plans = [
  fromDrawing(sample),
  fromDrawing(house),
  fromDrawing(duplex),
  fromDrawing(flat),
  {
    id: commons.id,
    file: commons.file,
    pages: commons.pages.map((page, i) => ({ number: i + 1, rooms: page.rooms })),
  },
  // 30 real plans from CubiCasa5K (#26), made by samples/make-cubicasa.mjs; rooms have polygons
  ...cubicasa,
]
