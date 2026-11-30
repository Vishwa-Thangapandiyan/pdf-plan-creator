import { HttpError } from './http-error.js'
import { ICON_TYPES } from './icon-types.js'

// Checks what the browser sends before it reaches the database, and says exactly what's wrong.
// The database checks the same rules again (backend/migrations/), as a last line of defence.

export const NAME_MAX = 120 // the same limit as the check on plans.name
export const ICONS_MAX = 2000

export function checkName(raw) {
  const name = typeof raw === 'string' ? raw.trim() : ''
  if (!name) throw new HttpError(400, 'Give the plan a name.')
  const length = [...name].length // counts characters, as Postgres does (an emoji is one)
  if (length > NAME_MAX) {
    throw new HttpError(
      400,
      `Keep the name to ${NAME_MAX} characters or fewer (this one has ${length}).`,
    )
  }
  return name
}

// The body of PUT /api/plans/:id: { name, icons: [{ page_number, icon_type, position_x, position_y }] }.
// Returns the cleaned-up version, or throws an HttpError naming the first problem.
export function checkSave(body) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    throw new HttpError(400, 'Send the plan as JSON: {"name": "...", "icons": [...]}.')
  }
  const name = checkName(body.name)
  if (!Array.isArray(body.icons)) {
    throw new HttpError(400, 'Send the icons as a list, even if it is empty: "icons": [].')
  }
  if (body.icons.length > ICONS_MAX) {
    throw new HttpError(
      400,
      `A plan can hold up to ${ICONS_MAX.toLocaleString('en-IN')} icons (this one has ${body.icons.length.toLocaleString('en-IN')}).`,
    )
  }
  return { name, icons: body.icons.map(checkIcon) }
}

// People count from 1, so the messages say "Icon 1" for the first icon in the list.
function checkIcon(icon, index) {
  const which = `Icon ${index + 1}`
  if (!icon || typeof icon !== 'object') throw new HttpError(400, `${which} isn't an icon.`)

  const { page_number, icon_type, position_x, position_y } = icon
  if (!ICON_TYPES.includes(icon_type)) {
    throw new HttpError(
      400,
      `${which} has an unknown icon type (${JSON.stringify(icon_type)}). Use one of: ${ICON_TYPES.join(', ')}.`,
    )
  }
  if (!Number.isInteger(page_number) || page_number < 1) {
    throw new HttpError(
      400,
      `${which} needs a page_number that is a whole number from 1 (it is ${JSON.stringify(page_number)}).`,
    )
  }
  for (const [field, value] of [
    ['position_x', position_x],
    ['position_y', position_y],
  ]) {
    if (typeof value !== 'number' || !(value >= 0 && value <= 100)) {
      throw new HttpError(
        400,
        `${which} is off the page: ${field} must be a number from 0 to 100 (it is ${JSON.stringify(value)}).`,
      )
    }
  }
  return { page_number, icon_type, position_x, position_y }
}

// "7" → 7. Anything that can't be a plan id (abc, 0, 1.5, too large) → null, which the routes
// answer with 404: there's no such plan, whatever was typed.
export function planIdFrom(raw) {
  if (!/^[1-9]\d{0,9}$/.test(raw)) return null
  const id = Number(raw)
  return id <= 2147483647 ? id : null // the largest integer Postgres stores
}
