// A 3BHK villa on one page, with room labels as real text.
// What it tests: names the 2BHK sample doesn't have (GARAGE, FOYER, STUDY, MASTER BEDROOM),
// three bedrooms and two toilets (so "bedroom" or "toilet" alone is ambiguous), and a GARAGE
// where the person may say "car parking".
// Drawing units on an 840 × 594 sheet (draw.mjs); rooms are rectangles: x, y, w, h.

export default {
  id: 'house-3bhk',
  file: 'house-3bhk.pdf',
  project: '3BHK VILLA',
  pages: [
    {
      drawing: 'GROUND FLOOR PLAN',
      rooms: [
        { name: 'MASTER BEDROOM', x: 40, y: 60, w: 210, h: 180 },
        { name: 'TOILET 1', x: 250, y: 60, w: 80, h: 90 },
        { name: 'STORE', x: 250, y: 150, w: 80, h: 90 },
        { name: 'BEDROOM 2', x: 330, y: 60, w: 150, h: 180 },
        { name: 'BEDROOM 3', x: 480, y: 60, w: 140, h: 180 },
        { name: 'GARAGE', x: 40, y: 240, w: 130, h: 280, open: true },
        { name: 'LIVING ROOM', x: 170, y: 240, w: 230, h: 180 },
        { name: 'FOYER', x: 170, y: 420, w: 120, h: 100, label: [230, 452] },
        { name: 'STUDY', x: 290, y: 420, w: 110, h: 100 },
        { name: 'DINING', x: 400, y: 240, w: 120, h: 140 },
        { name: 'TOILET 2', x: 520, y: 240, w: 100, h: 70, label: [580, 272] },
        { name: 'UTILITY', x: 520, y: 310, w: 100, h: 70, label: [580, 342] },
        { name: 'KITCHEN', x: 400, y: 380, w: 220, h: 140 },
      ],
      outer: 'M40 60 H620 V520 H170 M40 60 V240',
      open: 'M40 240 V520 H170',
      doors: [
        { at: [205, 520], along: 'x', len: 44, swing: -1 }, // main entrance, into the foyer
        { at: [245, 420], along: 'x', len: 36, swing: -1 }, // foyer → living room
        { at: [360, 420], along: 'x', len: 36, swing: 1 }, // living room → study
        { at: [200, 240], along: 'x', len: 36, swing: -1 }, // master bedroom
        { at: [250, 90], along: 'y', len: 30, swing: -1 }, // toilet 1, from the master bedroom
        { at: [270, 240], along: 'x', len: 30, swing: -1 }, // store
        { at: [350, 240], along: 'x', len: 36, swing: -1 }, // bedroom 2
        { at: [482, 240], along: 'x', len: 34, swing: -1 }, // bedroom 3
        { at: [400, 260], along: 'y', len: 80 }, // living room ↔ dining, open
        { at: [520, 255], along: 'y', len: 30, swing: 1 }, // toilet 2
        { at: [420, 380], along: 'x', len: 36, swing: 1 }, // dining → kitchen
        { at: [520, 330], along: 'y', len: 30, swing: 1 }, // dining → utility
      ],
      windows: [
        { at: [100, 60], along: 'x', len: 70 },
        { at: [40, 110], along: 'y', len: 70 },
        { at: [275, 60], along: 'x', len: 30 },
        { at: [370, 60], along: 'x', len: 70 },
        { at: [515, 60], along: 'x', len: 70 },
        { at: [620, 120], along: 'y', len: 60 },
        { at: [620, 255], along: 'y', len: 40 },
        { at: [620, 410], along: 'y', len: 70 },
        { at: [470, 520], along: 'x', len: 70 },
        { at: [320, 520], along: 'x', len: 50 },
      ],
      entrance: [227, 540],
    },
  ],
}
