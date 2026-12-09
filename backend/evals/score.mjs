// Scores one eval case (issue #13): did the agent do what the case expects?
//
// A case expects either icons in rooms, or a question:
//   { expect: [{ icon_type: 'tv', rooms: ['LIVING / DINING'] }] }   place these, in one of these rooms
//   { expect: [{ icon_type: 'tv', rooms: ['HOME OFFICE'], page: 3 }] } … on another page (#21)
//   { expect: 'ask' }                                                 ask, and place nothing
//   { expect: [{ made: 'piano', rooms: ['LIVING / DINING'] }] }      make an icon type whose
//                                    name has "piano" in it, and place it there (#29)
// An icon type made when no case asks for one fails the case: a couch is a sofa.
// An expected icon goes on the case's own page unless it names another. The agent's result is
// what runAgent() returns ({ suggestions, question, … }), and `roomsOn(page)` is the answer key
// for a page: [{ name, box: [left, top, right, bottom] }] in percent.
//
// A placement is right when its x, y falls inside a box of a room it may go in: the room's
// position on the page decides, not the room name the model wrote. A case passes when every
// expected icon is right and nothing else was placed.

const inside = (x, y, [left, top, right, bottom]) =>
  x >= left && x <= right && y >= top && y <= bottom

// Which room's box a point falls in (the first, for the record), or null.
export function roomAt(rooms, x, y) {
  return rooms.find((room) => inside(x, y, room.box)) ?? null
}

// Returns { pass, why, placed: [{ icon_type, page, x, y, landed, right }] }.
export function scoreCase(testCase, result, roomsOn) {
  const placed = result.suggestions.map(
    ({ icon_type, page_number: page, position_x: x, position_y: y }) => ({
      icon_type,
      page,
      x,
      y,
      landed: roomAt(roomsOn(page), x, y)?.name ?? null,
      right: false,
    }),
  )
  // "KITCHEN", or "KITCHEN on page 1" when it isn't the case's own page
  const named = (room, page) => (page === testCase.page ? room : `${room} on page ${page}`)

  if (testCase.expect === 'ask') {
    if (placed.length > 0) return { pass: false, why: 'placed icons instead of asking', placed }
    if (!result.question) return { pass: false, why: 'neither placed nor asked', placed }
    return { pass: true, why: 'asked', placed }
  }

  // Match each expected icon to one placement of that type in one of its rooms.
  const missing = []
  for (const want of testCase.expect) {
    const page = want.page ?? testCase.page
    const boxes = roomsOn(page).filter((room) => want.rooms.includes(room.name))
    // a type it made counts when its name has the word in it ("Grand piano" for 'piano')
    const madeOne = (key) =>
      (result.newIconTypes ?? []).some(
        (type) => type.key === key && type.label.toLowerCase().includes(want.made),
      )
    const hit = placed.find(
      (p) =>
        !p.right &&
        (want.made ? madeOne(p.icon_type) : p.icon_type === want.icon_type) &&
        p.page === page &&
        boxes.some((r) => inside(p.x, p.y, r.box)),
    )
    if (hit) hit.right = true
    else {
      const what = want.made ? `a new “${want.made}” type` : want.icon_type
      missing.push(`${what} in ${named(want.rooms.join(' or '), page)}`)
    }
  }
  const needless = testCase.expect.some((want) => want.made)
    ? []
    : (result.newIconTypes ?? []).map((type) => type.label)
  const extra = placed.filter((p) => !p.right)

  if (missing.length > 0) {
    const asked = result.question ? ' (it asked instead)' : ''
    return { pass: false, why: `missing ${missing.join(', ')}${asked}`, placed }
  }
  if (needless.length > 0) {
    return { pass: false, why: `made an icon type it didn’t need: ${needless.join(', ')}`, placed }
  }
  if (extra.length > 0) {
    const what = extra.map((p) => `${p.icon_type} in ${named(p.landed ?? 'no room', p.page)}`)
    return { pass: false, why: `extra: ${what.join(', ')}`, placed }
  }
  return { pass: true, why: 'all placed right', placed }
}
