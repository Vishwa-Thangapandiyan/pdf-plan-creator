// A 1BHK flat, printed as a scan: the page is a picture only, with no text the agent can read.
// What it tests: the agent must find the rooms in the drawing alone (the Agent tab says so),
// and the room check can't refuse a name, since there are no labels to check against.
// Drawing units on an 840 × 594 sheet (draw.mjs); rooms are rectangles: x, y, w, h.

export default {
  id: 'flat-1bhk-scan',
  file: 'flat-1bhk-scan.pdf',
  project: '1BHK FLAT',
  scanned: true,
  pages: [
    {
      drawing: 'FLOOR PLAN',
      rooms: [
        { name: 'BEDROOM', x: 120, y: 80, w: 210, h: 200 },
        { name: 'TOILET', x: 330, y: 80, w: 100, h: 110 },
        { name: 'WASH', x: 330, y: 190, w: 100, h: 90 },
        { name: 'KITCHEN', x: 430, y: 80, w: 130, h: 200 },
        { name: 'LIVING ROOM', x: 120, y: 280, w: 280, h: 220 },
        { name: 'DINING', x: 400, y: 280, w: 160, h: 120 },
        { name: 'BALCONY', x: 400, y: 400, w: 160, h: 100, open: true, label: [455, 460] },
      ],
      outer: 'M120 80 H560 V400 M120 80 V500 H400',
      open: 'M560 400 V500 H400',
      doors: [
        { at: [200, 500], along: 'x', len: 44, swing: -1 }, // main entrance, into the living room
        { at: [250, 280], along: 'x', len: 36, swing: -1 }, // bedroom
        { at: [330, 120], along: 'y', len: 30, swing: -1 }, // toilet, from the bedroom
        { at: [350, 280], along: 'x', len: 60 }, // wash area, open to the living room
        { at: [450, 280], along: 'x', len: 36, swing: -1 }, // kitchen
        { at: [505, 400], along: 'x', len: 40, swing: 1 }, // dining → balcony
      ],
      windows: [
        { at: [170, 80], along: 'x', len: 80 },
        { at: [120, 130], along: 'y', len: 90 },
        { at: [360, 80], along: 'x', len: 40 },
        { at: [460, 80], along: 'x', len: 70 },
        { at: [560, 130], along: 'y', len: 90 },
        { at: [120, 330], along: 'y', len: 100 },
      ],
      entrance: [222, 520],
    },
  ],
}
