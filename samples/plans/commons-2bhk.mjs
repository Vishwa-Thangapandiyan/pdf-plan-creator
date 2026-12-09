// A real 2BHK bungalow plan from Wikimedia Commons: someone else's drawing, as a picture.
// What it tests: a plan we didn't draw; no text layer (the agent reads the picture alone);
// two rooms printed with the same name ("BED ROOM"), and spellings like "W/C" and "ENT. LOBBY".
//
// Source: https://commons.wikimedia.org/wiki/File:2_bhk_Bungalow_floor_plan.jpg
// Credit: Jithurad4539, CC BY-SA 4.0 (https://creativecommons.org/licenses/by-sa/4.0/),
// via Wikimedia Commons. Unchanged; placed on a PDF page of the same shape.
//
// The boxes were measured on the picture (5 Dec 2026) and checked by drawing them over it.
// They are percent of the page [left, top, right, bottom], the unit the agent's x and y use.

export default {
  id: 'commons-2bhk',
  file: 'commons-2bhk.pdf',
  source: {
    file: '2_bhk_Bungalow_floor_plan.jpg',
    pixels: { width: 2160, height: 2576 },
    url: 'https://commons.wikimedia.org/wiki/File:2_bhk_Bungalow_floor_plan.jpg',
    credit: 'Jithurad4539, CC BY-SA 4.0, via Wikimedia Commons',
  },
  pages: [
    {
      rooms: [
        { name: 'UTILITY', box: [47.7, 19.7, 78.2, 25.5] },
        { name: 'KITCHEN', box: [48.3, 25.5, 77.6, 44.0] },
        { name: 'LIVING ROOM', box: [18.5, 44.0, 51.9, 66.0] },
        { name: 'DINING', box: [51.9, 44.0, 62.6, 66.0] },
        { name: 'W/C', box: [68.6, 44.3, 77.6, 49.2] },
        { name: 'BATH', box: [63.0, 49.5, 77.6, 57.3] },
        { name: 'TOILET', box: [63.0, 57.5, 77.6, 66.0] },
        { name: 'ENT. LOBBY', box: [18.5, 66.5, 34.6, 81.5] },
        { name: 'BED ROOM', where: 'left', box: [34.6, 66.5, 56.1, 88.0] },
        { name: 'BED ROOM', where: 'right', box: [56.7, 66.5, 78.2, 88.0] },
      ],
    },
  ],
}
