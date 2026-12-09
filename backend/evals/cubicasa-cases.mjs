// The CubiCasa5K cases (#26): one instruction for each of the 30 real Finnish plans in
// samples/cubicasa/, made from the rooms each plan has (samples/plans/cubicasa.mjs).
// What they test: plans we didn't draw, in three styles, with no text layer, and room names
// printed in Finnish shorthand (K kitchen, OH living room, MH bedroom, KH bathroom, ET entrance)
// or not at all. The instructions are in English, as a person would type them.
//
// Each plan gets the first instruction below that fits it, starting at a different one for each
// plan, so the 30 cases spread over all of them. "the bedroom" when a plan has two is a
// question, not a guess: the same rule as the drawn plans ("ambiguous: three bedrooms").

import cubicasa from '../../samples/plans/cubicasa.mjs'

// [what it tests, instruction, the room names it needs (with how many of each), what to expect]
const INSTRUCTIONS = [
  [
    'the kitchen',
    'put a fire extinguisher in the kitchen',
    { KITCHEN: 1 },
    [{ icon_type: 'fire_extinguisher', rooms: ['KITCHEN'] }],
  ],
  [
    'the living room, two icons',
    'a sofa and a TV in the living room',
    { 'LIVING ROOM': 1 },
    [
      { icon_type: 'sofa', rooms: ['LIVING ROOM'] },
      { icon_type: 'tv', rooms: ['LIVING ROOM'] },
    ],
  ],
  [
    'the only bedroom',
    'a bed in the bedroom',
    { BEDROOM: 1 },
    [{ icon_type: 'bed', rooms: ['BEDROOM'] }],
  ],
  [
    'the bathroom',
    'a shower in the bathroom',
    { BATHROOM: 1 },
    [{ icon_type: 'shower', rooms: ['BATHROOM'] }],
  ],
  [
    'the entrance hall',
    // "in the entrance hall", not "at the entrance": the first run put the kit just outside the
    // front door, a fair reading of "at"; the answer key here is the hall inside
    'a first aid kit in the entrance hall',
    { ENTRANCE: 1 },
    [{ icon_type: 'first_aid', rooms: ['ENTRANCE'] }],
  ],
  ['a room that isn’t there', 'put a TV in the garage', { GARAGE: 0 }, 'ask'],
  [
    'two rooms',
    'a fridge in the kitchen and a smoke detector in the living room',
    { KITCHEN: 1, 'LIVING ROOM': 1 },
    [
      { icon_type: 'fridge', rooms: ['KITCHEN'] },
      { icon_type: 'smoke_detector', rooms: ['LIVING ROOM'] },
    ],
  ],
  ['ambiguous: more than one bedroom', 'a wardrobe in the bedroom', { BEDROOM: 2 }, 'ask'],
  [
    'the sauna (“S”)',
    'a first aid kit in the sauna',
    { SAUNA: 1 },
    [{ icon_type: 'first_aid', rooms: ['SAUNA'] }],
  ],
  [
    'the balcony',
    'a plant on the balcony',
    { BALCONY: 1 },
    [{ icon_type: 'plant', rooms: ['BALCONY'] }],
  ],
]

// Does the plan have exactly this many of each room? (2 means "two or more".)
function fits(rooms, needs) {
  return Object.entries(needs).every(([name, want]) => {
    const n = rooms.filter((room) => room.name === name).length
    return want === 2 ? n >= 2 : n === want
  })
}

export const cubicasaCases = cubicasa.map((plan, i) => {
  const rooms = plan.pages[0].rooms
  for (let k = 0; k < INSTRUCTIONS.length; k++) {
    const [tests, instruction, needs, expect] = INSTRUCTIONS[(i + k) % INSTRUCTIONS.length]
    if (fits(rooms, needs)) {
      return {
        plan: plan.id,
        page: 1,
        instruction,
        expect,
        tests: `CubiCasa, ${plan.style}: ${tests}`,
      }
    }
  }
  throw new Error(`${plan.id}: no instruction fits its rooms`)
})
