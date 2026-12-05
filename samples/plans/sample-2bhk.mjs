// The 2BHK sample from Step 2 (samples/2bhk-sample.pdf, drawn by hand in
// docs/design/prototypes/shared/plans/plan-2bhk.svg and plan-2bhk-p2.svg). Both pages have
// the same layout. Its rooms here are read off the SVG's walls, in the same drawing units as
// the plans in this folder, for the agent eval's answer boxes.

const rooms = [
  { name: 'BEDROOM 1', x: 40, y: 60, w: 210, h: 210 },
  { name: 'TOILET', x: 250, y: 60, w: 110, h: 110 },
  { name: 'POOJA', x: 250, y: 170, w: 110, h: 100 },
  { name: 'BEDROOM 2', x: 360, y: 60, w: 260, h: 210 },
  { name: 'BALCONY', x: 400, y: 26, w: 200, h: 34 },
  { name: 'CAR PARKING', x: 40, y: 270, w: 170, h: 250 },
  { name: 'LIVING / DINING', x: 210, y: 270, w: 240, h: 250 },
  { name: 'KITCHEN', x: 450, y: 270, w: 170, h: 150 },
  { name: 'UTILITY', x: 450, y: 420, w: 170, h: 100 },
  // the door in the bottom wall, the space outside it and the words "MAIN ENTRANCE"
  { name: 'MAIN ENTRANCE', x: 277, y: 490, w: 90, h: 82 },
]

export default {
  id: 'sample-2bhk',
  file: '2bhk-sample.pdf',
  project: '2BHK RESIDENCE',
  pages: [{ rooms }, { rooms }],
}
