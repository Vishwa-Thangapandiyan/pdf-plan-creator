// Which of a page's labels name rooms, and which room a name means. Used by the agent's checks
// (validate.js) and by the labels route, which gives the Agent tab its room chips. One list for
// both, so the panel offers exactly the rooms the checks accept.
//
// A page's text includes its title block: "GROUND FLOOR PLAN", "SCALE", "SHEET", "1 OF 2".
// Those aren't rooms. The agent still reads all of the text (loop.js); it just can't place an
// icon "in SCALE".

// Title-block field names (IS 962 and common practice), as whole labels
const FIELDS = new Set([
  'DRAWING',
  'DRAWING NO',
  'PROJECT',
  'CLIENT',
  'NOTE',
  'NOTES',
  'SCALE',
  'SHEET',
  'DATE',
  'DRAWN BY',
  'CHECKED BY',
  'TITLE',
])
const TITLE_WORDS = /\b(PLAN|CONVENTIONS|DIMENSIONS)\b/ // "GROUND FLOOR PLAN", "ALL DIMENSIONS IN MM"
const SHEET_COUNT = /^\d+\s+OF\s+\d+$/ // "1 OF 2"

// "Living / Dining " → "LIVING / DINING": case, full stops, colons and spacing don't matter.
const plain = (text) => text.toUpperCase().replace(/[.:]/g, '').replace(/\s+/g, ' ').trim()

// A title block is a small table: each field's value is printed just below its name, a little
// to the right ("PROJECT" at 80.8, 73.2, then "2BHK RESIDENCE" at 84.3, 75.4 on the sample).
// Within this distance (percent of the page), the label under a field name is its value.
const VALUE_BELOW = 4
const VALUE_ACROSS = 8

// The labels that are the values of title-block fields: the closest label just below each.
function fieldValues(labels) {
  const values = new Set()
  for (const field of labels.filter(({ text }) => FIELDS.has(plain(text)))) {
    const below = labels.filter(
      (label) =>
        label.y > field.y &&
        label.y - field.y <= VALUE_BELOW &&
        Math.abs(label.x - field.x) <= VALUE_ACROSS,
    )
    below.sort((a, b) => a.y - b.y)
    if (below[0]) values.add(below[0])
  }
  return values
}

// The labels that name rooms, in the order the page lists them, each once.
export function roomLabels(labels) {
  const values = fieldValues(labels) // "2BHK RESIDENCE", the project's name, isn't a room
  const seen = new Set()
  return labels.filter((label) => {
    const name = plain(label.text)
    const keep =
      name !== '' &&
      !FIELDS.has(name) &&
      !values.has(label) &&
      !TITLE_WORDS.test(name) &&
      !SHEET_COUNT.test(name) &&
      !seen.has(name)
    seen.add(name)
    return keep
  })
}

// Which room on the page a name means. Returns { room, label } (the label as printed, and the
// label itself with its x, y), or { matches } when the name fits none of them, or more than one.
//   "Kitchen" → KITCHEN       "living" → LIVING / DINING (a whole word of the label)
//   "BED"     → none          (part of a word isn't enough)
//   "bedroom" → BEDROOM 1 and BEDROOM 2: two matches, so the caller asks which
export function findRoom(rooms, name) {
  const wanted = plain(name)
  const exact = rooms.find((label) => plain(label.text) === wanted)
  if (exact) return { room: exact.text, label: exact }
  const words = wanted.split(/[^A-Z0-9]+/).filter(Boolean)
  const matches = rooms.filter((label) => {
    const labelWords = new Set(plain(label.text).split(/[^A-Z0-9]+/))
    return words.length > 0 && words.every((word) => labelWords.has(word))
  })
  return matches.length === 1 ? { room: matches[0].text, label: matches[0] } : { matches }
}
