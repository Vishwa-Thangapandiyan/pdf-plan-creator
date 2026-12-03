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

// The labels that name rooms, in the order the page lists them, each once.
export function roomLabels(labels) {
  const seen = new Set()
  return labels.filter(({ text }) => {
    const name = plain(text)
    const keep =
      name !== '' &&
      !FIELDS.has(name) &&
      !TITLE_WORDS.test(name) &&
      !SHEET_COUNT.test(name) &&
      !seen.has(name)
    seen.add(name)
    return keep
  })
}

// Which room on the page a name means. Returns { room } (the label as printed), or
// { matches } when the name fits none of them, or more than one.
//   "Kitchen" → KITCHEN       "living" → LIVING / DINING (a whole word of the label)
//   "BED"     → none          (part of a word isn't enough)
//   "bedroom" → BEDROOM 1 and BEDROOM 2: two matches, so the caller asks which
export function findRoom(rooms, name) {
  const wanted = plain(name)
  const exact = rooms.find((label) => plain(label.text) === wanted)
  if (exact) return { room: exact.text }
  const words = wanted.split(/[^A-Z0-9]+/).filter(Boolean)
  const matches = rooms.filter((label) => {
    const labelWords = new Set(plain(label.text).split(/[^A-Z0-9]+/))
    return words.length > 0 && words.every((word) => labelWords.has(word))
  })
  return matches.length === 1 ? { room: matches[0].text } : { matches }
}
