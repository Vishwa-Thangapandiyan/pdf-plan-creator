// The agent eval's cases (issue #13): one instruction on one page of a sample plan, and what a
// good agent does. Rooms are named as in the plan's answer key (samples/plans/index.mjs).
//   expect: [{ icon_type, rooms: [...] }]  place each, inside one of those rooms' boxes
//   expect: [{ …, page: 3 }]               … on page 3, not the page on screen (issue #21)
//   expect: 'ask'                          ask the person, and place nothing
// `tests` says what the case is for, so a failure points at a skill, not just a number.
// Add a case when the agent gets something wrong in real use: that is what keeps it fixed.
// The 30 CubiCasa5K cases (#26) are made from their plans' rooms, in cubicasa-cases.mjs.

import { cubicasaCases } from './cubicasa-cases.mjs'

const ours = [
  // ---- the first sample: room names as text ----
  {
    plan: 'sample-2bhk',
    page: 1,
    instruction: 'put a fire extinguisher in the kitchen',
    expect: [{ icon_type: 'fire_extinguisher', rooms: ['KITCHEN'] }],
    tests: 'one icon, one room',
  },
  {
    plan: 'sample-2bhk',
    page: 1,
    instruction:
      'Place a fire extinguisher icon inside the kitchen entrance and add a Parking icon near the main entrance.',
    expect: [
      { icon_type: 'fire_extinguisher', rooms: ['KITCHEN'] },
      { icon_type: 'parking', rooms: ['MAIN ENTRANCE', 'CAR PARKING'] },
    ],
    tests: 'the spec’s own example (§11.1)',
  },
  {
    plan: 'sample-2bhk',
    page: 1,
    instruction: 'a sofa and a TV in the living room',
    expect: [
      { icon_type: 'sofa', rooms: ['LIVING / DINING'] },
      { icon_type: 'tv', rooms: ['LIVING / DINING'] },
    ],
    tests: 'two icons in one room; a partial name (“living room”)',
  },
  {
    plan: 'sample-2bhk',
    page: 2,
    instruction: 'first aid in the pooja room',
    expect: [{ icon_type: 'first_aid', rooms: ['POOJA'] }],
    tests: 'page 2; a small room',
  },
  {
    plan: 'sample-2bhk',
    page: 1,
    instruction: 'put a TV in the gym',
    expect: 'ask',
    tests: 'a room that isn’t there',
  },

  // ---- the 16 icon types added in Step 7 (#23) ----
  {
    plan: 'house-3bhk',
    page: 1,
    instruction: 'a bed and a wardrobe in bedroom 2, and a smoke detector in the master bedroom',
    expect: [
      { icon_type: 'bed', rooms: ['BEDROOM 2'] },
      { icon_type: 'wardrobe', rooms: ['BEDROOM 2'] },
      { icon_type: 'smoke_detector', rooms: ['MASTER BEDROOM'] },
    ],
    tests: 'new icon types: furniture and a safety sign, two rooms',
  },
  {
    plan: 'house-3bhk',
    page: 1,
    instruction: 'a washing machine in the utility and a fridge in the kitchen',
    expect: [
      { icon_type: 'washing_machine', rooms: ['UTILITY'] },
      { icon_type: 'fridge', rooms: ['KITCHEN'] },
    ],
    tests: 'new icon types: kitchen and utility',
  },
  {
    plan: 'sample-2bhk',
    page: 1,
    instruction: 'put a WC and a shower in the toilet, and an emergency exit at the main entrance',
    expect: [
      { icon_type: 'wc', rooms: ['TOILET'] },
      { icon_type: 'shower', rooms: ['TOILET'] },
      { icon_type: 'emergency_exit', rooms: ['MAIN ENTRANCE', 'LIVING / DINING'] },
    ],
    tests: 'new icon types: bathroom, and an exit sign by a door',
  },

  // ---- 3BHK: new names, ambiguity ----
  {
    plan: 'house-3bhk',
    page: 1,
    instruction: 'a TV in the master bedroom',
    expect: [{ icon_type: 'tv', rooms: ['MASTER BEDROOM'] }],
    tests: 'a new room name',
  },
  {
    plan: 'house-3bhk',
    page: 1,
    instruction: 'put a parking icon where the car goes',
    expect: [{ icon_type: 'parking', rooms: ['GARAGE'] }],
    tests: 'a room described, not named',
  },
  {
    plan: 'house-3bhk',
    page: 1,
    instruction: 'a stove in the kitchen and a first aid kit in the utility',
    expect: [
      { icon_type: 'kitchen_stove', rooms: ['KITCHEN'] },
      { icon_type: 'first_aid', rooms: ['UTILITY'] },
    ],
    tests: 'two icons, two rooms',
  },
  // ---- icon types of your own (#29): make one only when none of the 22 fits ----
  {
    plan: 'sample-2bhk',
    page: 1,
    instruction: 'a piano in the living room',
    expect: [{ made: 'piano', rooms: ['LIVING / DINING'] }],
    tests: 'no icon type fits: make “Piano”, then place it',
  },
  {
    plan: 'sample-2bhk',
    page: 1,
    instruction: 'put a couch in the living room',
    expect: [{ icon_type: 'sofa', rooms: ['LIVING / DINING'] }],
    tests: 'a couch is a sofa: use it, make nothing',
  },
  {
    plan: 'house-3bhk',
    page: 1,
    instruction: 'put a sofa in the hall',
    expect: [{ icon_type: 'sofa', rooms: ['LIVING ROOM'] }],
    tests: 'Indian English: the hall is the living room',
  },
  {
    plan: 'house-3bhk',
    page: 1,
    instruction: 'put a TV in the bedroom',
    expect: 'ask',
    tests: 'ambiguous: three bedrooms',
  },
  {
    plan: 'house-3bhk',
    page: 1,
    instruction: 'a fire extinguisher by the swimming pool',
    expect: 'ask',
    tests: 'a room that isn’t there',
  },

  // ---- duplex: one floor per page ----
  {
    plan: 'duplex-3floor',
    page: 1,
    instruction: 'parking in the car porch and a stove in the kitchen',
    expect: [
      { icon_type: 'parking', rooms: ['CAR PORCH'] },
      { icon_type: 'kitchen_stove', rooms: ['KITCHEN'] },
    ],
    tests: 'ground floor',
  },
  {
    plan: 'duplex-3floor',
    page: 2,
    instruction: 'put a TV in the family lounge',
    expect: [{ icon_type: 'tv', rooms: ['FAMILY LOUNGE'] }],
    tests: 'first floor',
  },
  {
    plan: 'duplex-3floor',
    page: 2,
    instruction: 'put a stove in the kitchen',
    expect: [{ icon_type: 'kitchen_stove', rooms: ['KITCHEN'], page: 1 }],
    tests: 'the room is on another page (#21; it asked before the agent read every page)',
  },
  {
    plan: 'duplex-3floor',
    page: 3,
    instruction: 'a first aid kit in the home office',
    expect: [{ icon_type: 'first_aid', rooms: ['HOME OFFICE'] }],
    tests: 'third page',
  },

  // ---- duplex: rooms on other pages (issue #21) ----
  {
    plan: 'duplex-3floor',
    page: 1,
    instruction: 'a TV in the home office',
    expect: [{ icon_type: 'tv', rooms: ['HOME OFFICE'], page: 3 }],
    tests: 'two floors up from the page on screen',
  },
  {
    plan: 'duplex-3floor',
    page: 3,
    instruction: 'parking in the car porch',
    expect: [{ icon_type: 'parking', rooms: ['CAR PORCH'], page: 1 }],
    tests: 'two floors down',
  },
  {
    plan: 'duplex-3floor',
    page: 2,
    instruction: 'a sofa in the family lounge and a fire extinguisher in the kitchen',
    expect: [
      { icon_type: 'sofa', rooms: ['FAMILY LOUNGE'] },
      { icon_type: 'fire_extinguisher', rooms: ['KITCHEN'], page: 1 },
    ],
    tests: 'one icon on this page, one on another',
  },
  {
    plan: 'duplex-3floor',
    page: 1,
    instruction: 'put a TV in the gym',
    expect: 'ask',
    tests: 'a room on no page of the plan',
  },

  // ---- the scan: the drawing alone ----
  {
    plan: 'flat-1bhk-scan',
    page: 1,
    instruction: 'put a stove in the kitchen',
    expect: [{ icon_type: 'kitchen_stove', rooms: ['KITCHEN'] }],
    tests: 'no text: reading the picture',
  },
  {
    plan: 'flat-1bhk-scan',
    page: 1,
    instruction: 'a sofa in the living room and a TV in the bedroom',
    expect: [
      { icon_type: 'sofa', rooms: ['LIVING ROOM'] },
      { icon_type: 'tv', rooms: ['BEDROOM'] },
    ],
    tests: 'no text: two rooms from the picture',
  },
  {
    plan: 'flat-1bhk-scan',
    page: 1,
    instruction: 'a fire extinguisher in the garage',
    expect: 'ask',
    tests: 'no text: a room that isn’t there',
  },

  // ---- the online plan: someone else's drawing, as a picture ----
  {
    plan: 'commons-2bhk',
    page: 1,
    instruction: 'a stove in the kitchen',
    expect: [{ icon_type: 'kitchen_stove', rooms: ['KITCHEN'] }],
    tests: 'a real plan; colour and furniture',
  },
  {
    plan: 'commons-2bhk',
    page: 1,
    instruction: 'a sofa in the living room',
    expect: [{ icon_type: 'sofa', rooms: ['LIVING ROOM'] }],
    tests: 'a real plan',
  },
  {
    plan: 'commons-2bhk',
    page: 1,
    instruction: 'a first aid kit in the entrance lobby',
    expect: [{ icon_type: 'first_aid', rooms: ['ENT. LOBBY'] }],
    tests: 'an abbreviated label (“ENT. LOBBY”)',
  },
  {
    plan: 'commons-2bhk',
    page: 1,
    instruction: 'put a TV in the bed room',
    expect: 'ask',
    tests: 'ambiguous: two rooms printed “BED ROOM”',
  },
]

export const cases = [...ours, ...cubicasaCases]
