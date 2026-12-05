// A duplex with a terrace: three pages, one per floor, with room labels as real text.
// What it tests: the agent sees one page at a time, so "put a TV in the home office" works
// only on page 3, and "a stove in the kitchen" asked on page 2 should get a question, not a
// guess. CAR PORCH is where "parking" goes.
// Drawing units on an 840 × 594 sheet (draw.mjs); rooms are rectangles: x, y, w, h.

const outer = 'M60 70 H600 V500 H230 M60 70 V300'
const stairs = { name: 'STAIRCASE', x: 230, y: 170, w: 90, h: 130, stairs: true }

export default {
  id: 'duplex-3floor',
  file: 'duplex-3floor.pdf',
  project: 'DUPLEX HOUSE',
  pages: [
    {
      drawing: 'GROUND FLOOR PLAN',
      rooms: [
        { name: 'GUEST BEDROOM', x: 60, y: 70, w: 170, h: 230 },
        { name: 'TOILET', x: 230, y: 70, w: 90, h: 100 },
        stairs,
        { name: 'KITCHEN', x: 320, y: 70, w: 140, h: 150 },
        { name: 'DINING', x: 460, y: 70, w: 140, h: 150 },
        { name: 'LIVING ROOM', x: 320, y: 220, w: 280, h: 280 },
        { name: 'FOYER', x: 230, y: 300, w: 90, h: 200 },
        { name: 'CAR PORCH', x: 60, y: 300, w: 170, h: 200, open: true },
      ],
      outer,
      open: 'M60 300 V500 H230',
      doors: [
        { at: [255, 500], along: 'x', len: 40, swing: -1 }, // main entrance, into the foyer
        { at: [320, 380], along: 'y', len: 40, swing: 1 }, // foyer → living room
        { at: [230, 255], along: 'y', len: 36, swing: -1 }, // guest bedroom
        { at: [250, 170], along: 'x', len: 30, swing: -1 }, // toilet
        { at: [340, 220], along: 'x', len: 36, swing: -1 }, // living room → kitchen
        { at: [460, 100], along: 'y', len: 60 }, // kitchen ↔ dining, open
        { at: [490, 220], along: 'x', len: 70 }, // dining ↔ living room, open
      ],
      windows: [
        { at: [110, 70], along: 'x', len: 70 },
        { at: [60, 130], along: 'y', len: 70 },
        { at: [260, 70], along: 'x', len: 30 },
        { at: [360, 70], along: 'x', len: 60 },
        { at: [500, 70], along: 'x', len: 70 },
        { at: [600, 110], along: 'y', len: 60 },
        { at: [600, 300], along: 'y', len: 100 },
        { at: [420, 500], along: 'x', len: 80 },
      ],
      entrance: [275, 520],
    },
    {
      drawing: 'FIRST FLOOR PLAN',
      rooms: [
        { name: 'BEDROOM 1', x: 60, y: 70, w: 170, h: 230 },
        { name: 'TOILET 1', x: 230, y: 70, w: 90, h: 100 },
        stairs,
        { name: 'BEDROOM 2', x: 320, y: 70, w: 180, h: 190 },
        { name: 'TOILET 2', x: 500, y: 70, w: 100, h: 90, label: [565, 132] },
        { name: 'DRESS', x: 500, y: 160, w: 100, h: 100, label: [565, 238] },
        { name: 'FAMILY LOUNGE', x: 320, y: 260, w: 280, h: 240 },
        { name: 'PASSAGE', x: 230, y: 300, w: 90, h: 200 },
        { name: 'BALCONY', x: 60, y: 300, w: 170, h: 200, open: true },
      ],
      outer,
      open: 'M60 300 V500 H230',
      doors: [
        { at: [230, 255], along: 'y', len: 36, swing: -1 }, // bedroom 1
        { at: [250, 170], along: 'x', len: 30, swing: -1 }, // toilet 1
        { at: [340, 260], along: 'x', len: 36, swing: -1 }, // bedroom 2
        { at: [500, 95], along: 'y', len: 30, swing: 1 }, // toilet 2, from bedroom 2
        { at: [500, 190], along: 'y', len: 36, swing: 1 }, // dress, from bedroom 2
        { at: [320, 380], along: 'y', len: 40, swing: 1 }, // passage → family lounge
        { at: [230, 448], along: 'y', len: 40, swing: 1 }, // balcony → passage
      ],
      windows: [
        { at: [110, 70], along: 'x', len: 70 },
        { at: [60, 130], along: 'y', len: 70 },
        { at: [260, 70], along: 'x', len: 30 },
        { at: [370, 70], along: 'x', len: 70 },
        { at: [530, 70], along: 'x', len: 40 },
        { at: [600, 180], along: 'y', len: 50 },
        { at: [600, 320], along: 'y', len: 100 },
        { at: [420, 500], along: 'x', len: 100 },
      ],
    },
    {
      drawing: 'TERRACE FLOOR PLAN',
      rooms: [
        { name: 'HOME OFFICE', x: 60, y: 70, w: 170, h: 230 },
        { name: 'TOILET', x: 230, y: 70, w: 90, h: 100 },
        stairs,
        { name: 'LAUNDRY', x: 320, y: 70, w: 120, h: 100 },
        { name: 'STORE', x: 440, y: 70, w: 160, h: 100 },
        { name: 'OPEN TERRACE', x: 320, y: 170, w: 280, h: 330, open: true },
        { name: 'SIT-OUT', x: 60, y: 300, w: 260, h: 200, open: true },
      ],
      outer: 'M60 70 H600 V170 H320 V300 H60 Z',
      open: 'M600 170 V500 H60 V300',
      doors: [
        { at: [230, 255], along: 'y', len: 36, swing: -1 }, // home office
        { at: [250, 170], along: 'x', len: 30, swing: -1 }, // toilet
        { at: [340, 170], along: 'x', len: 30, swing: -1 }, // laundry
        { at: [480, 170], along: 'x', len: 36, swing: -1 }, // store
        { at: [320, 220], along: 'y', len: 36, swing: 1 }, // staircase → open terrace
      ],
      windows: [
        { at: [110, 70], along: 'x', len: 70 },
        { at: [60, 130], along: 'y', len: 70 },
        { at: [360, 70], along: 'x', len: 50 },
        { at: [500, 70], along: 'x', len: 60 },
      ],
    },
  ],
}
