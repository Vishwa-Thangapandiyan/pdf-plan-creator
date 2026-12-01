// Dates the Indian English way (ADR 0004): "29 Nov 2026". Times are 24-hour, as on the editor's
// "Saved at 14:32".

// Month names written out, because Intl's en-IN writes September as "Sept"
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
const TIME = new Intl.DateTimeFormat('en-GB', { hour: '2-digit', minute: '2-digit' })

/** "29 Nov 2026" */
export function formatDate(iso) {
  const at = new Date(iso)
  return `${at.getDate()} ${MONTHS[at.getMonth()]} ${at.getFullYear()}`
}

/** When a plan was last saved: "Today, 11:05" for today, otherwise its date. */
export function savedWhen(iso, now = new Date()) {
  const at = new Date(iso)
  return at.toDateString() === now.toDateString() ? `Today, ${TIME.format(at)}` : formatDate(iso)
}

/** In a sentence: "at 11:05" for today, otherwise "on 27 Nov 2026". */
export function atOrOn(iso, now = new Date()) {
  const at = new Date(iso)
  return at.toDateString() === now.toDateString()
    ? `at ${TIME.format(at)}`
    : `on ${formatDate(iso)}`
}

/** "1 page", "2 pages", "No icons yet", "1 icon", "9 icons" */
export function count(n, one, many = `${one}s`, none = `No ${many} yet`) {
  if (n === 0) return none
  return n === 1 ? `1 ${one}` : `${n} ${many}`
}
