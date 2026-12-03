// Which of a page's labels to offer as rooms in the Agent tab. The API returns every line of
// text on the page (backend/src/pages/read-page.js), and a drawing's title block adds words that
// aren't rooms: "GROUND FLOOR PLAN", "SCALE", "SHEET", "1 OF 2". Those are left out of the chips
// here; the agent itself still reads all of them.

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

/** The labels that name rooms, in the order the page lists them, without repeats. */
export function roomLabels(labels) {
  const seen = new Set()
  return labels.filter(({ text }) => {
    const plain = text.toUpperCase().replace(/[.:]/g, '').replace(/\s+/g, ' ').trim()
    const keep =
      !FIELDS.has(plain) && !TITLE_WORDS.test(plain) && !SHEET_COUNT.test(plain) && !seen.has(plain)
    seen.add(plain)
    return keep
  })
}
