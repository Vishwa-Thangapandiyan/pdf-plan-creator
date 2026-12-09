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
// `pageCount` is how many pages the plan's PDF has (null for plans made before it was counted).
// `iconTypes` is every icon type an icon may have: the 22, then your own (icon-type-store.js).
// Returns the cleaned-up version, or throws an HttpError naming the first problem.
export function checkSave(body, { pageCount = null, iconTypes = ICON_TYPES } = {}) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    throw new HttpError(400, 'Send the plan as JSON: {"name": "...", "icons": [...]}.')
  }
  const name = checkName(body.name)
  if (!Array.isArray(body.icons)) {
    throw new HttpError(400, 'Send the icons as a list, even if it is empty: "icons": [].')
  }
  if (body.icons.length > ICONS_MAX) {
    const count = (n) => n.toLocaleString('en-IN')
    throw new HttpError(
      400,
      `A plan can hold up to ${count(ICONS_MAX)} icons (this one has ${count(body.icons.length)}).`,
    )
  }
  return {
    name,
    icons: body.icons.map((icon, index) => checkIcon(icon, index, pageCount, iconTypes)),
  }
}

const INT_MAX = 2147483647 // the largest integer Postgres stores
// People count from 1, so the messages say "Icon 1" for the first icon in the list.
function checkIcon(icon, index, pageCount, iconTypes) {
  const which = `Icon ${index + 1}`
  const fail = (message) => {
    throw new HttpError(400, `${which} ${message}`)
  }
  if (!icon || typeof icon !== 'object' || Array.isArray(icon)) fail("isn't an icon.")

  const { page_number, icon_type, position_x, position_y } = icon
  const list = iconTypes.join(', ')
  if (icon_type === undefined) fail(`needs an icon_type: one of ${list}.`)
  if (!iconTypes.includes(icon_type)) {
    fail(`has an unknown icon type (${JSON.stringify(icon_type)}). Use one of: ${list}.`)
  }

  if (page_number === undefined) fail('needs a page_number, counting pages from 1.')
  if (!Number.isInteger(page_number) || page_number < 1 || page_number > INT_MAX) {
    fail(
      `needs a page_number that is a whole number from 1 (it is ${JSON.stringify(page_number)}).`,
    )
  }
  if (pageCount !== null && page_number > pageCount) {
    fail(
      `is on page ${page_number}, but this plan has ${pageCount} ${pageCount === 1 ? 'page' : 'pages'}.`,
    )
  }

  for (const [field, value] of [
    ['position_x', position_x],
    ['position_y', position_y],
  ]) {
    if (value === undefined) fail(`needs a ${field}: a number from 0 to 100.`)
    if (typeof value !== 'number' || !Number.isFinite(value)) {
      fail(`needs a ${field} that is a number from 0 to 100 (it is ${JSON.stringify(value)}).`)
    }
    if (value < 0 || value > 100)
      fail(`is off the page: ${field} must be from 0 to 100 (it is ${value}).`)
  }
  return { page_number, icon_type, position_x, position_y }
}

export const INSTRUCTION_MAX = 500

export const QUESTION_MAX = 1000 // the agent's own question, sent back with the answer
export const PLACED_MAX = 30

// The body of POST /api/plans/:id/agent: { "page": 1, "instruction": "put a fire extinguisher in
// the kitchen" }, plus, when answering the agent's question, "follow_up": { "question": "…",
// "answer": "…", "placed": [{ "icon_type": "tv", "room": "KITCHEN" }] }. `pageCount` is how many
// pages the plan has; `iconTypes` every icon type there is. Returns { page, instruction, followUp }
// (followUp is null without one).
export function checkAgentRequest(body, { pageCount, iconTypes = ICON_TYPES }) {
  const {
    page,
    instruction: raw,
    follow_up: followUp = null,
  } = body && typeof body === 'object' ? body : {}
  const instruction = typeof raw === 'string' ? raw.trim() : ''
  if (!instruction) {
    throw new HttpError(400, 'Type an instruction, like “put a fire extinguisher in the kitchen”.')
  }
  const length = [...instruction].length
  if (length > INSTRUCTION_MAX) {
    throw new HttpError(
      400,
      `Keep the instruction to ${INSTRUCTION_MAX} characters or fewer (this one has ${length}).`,
    )
  }
  if (!Number.isInteger(page) || page < 1 || page > pageCount) {
    const pages = pageCount === 1 ? '1 page' : `${pageCount} pages`
    throw new HttpError(
      400,
      `Send the page on screen, where the agent starts, as a number from 1 (this plan has ${pages}).`,
    )
  }
  return {
    page,
    instruction,
    followUp: followUp === null ? null : checkFollowUp(followUp, iconTypes),
  }
}

// The answer to the agent's question. The answer is what the person typed, so it has the same
// limit as an instruction; the question came from the agent, so it gets more room.
function checkFollowUp(followUp, iconTypes) {
  const { question, answer, placed = [] } = typeof followUp === 'object' ? followUp : {}
  const text = (value) => (typeof value === 'string' ? value.trim() : '')
  if (!text(question) || [...text(question)].length > QUESTION_MAX) {
    throw new HttpError(400, 'Send the agent’s question with the answer, as it asked it.')
  }
  const said = text(answer)
  if (!said) throw new HttpError(400, 'Type an answer to the agent’s question.')
  const length = [...said].length
  if (length > INSTRUCTION_MAX) {
    throw new HttpError(
      400,
      `Keep the answer to ${INSTRUCTION_MAX} characters or fewer (this one has ${length}).`,
    )
  }
  const fine = (icon) =>
    iconTypes.includes(icon?.icon_type) && text(icon?.room) && icon.room.length <= 100
  if (!Array.isArray(placed) || placed.length > PLACED_MAX || !placed.every(fine)) {
    throw new HttpError(
      400,
      `Send the icons already suggested as a list of up to ${PLACED_MAX}, each with an icon type and a room.`,
    )
  }
  return {
    question: text(question),
    answer: said,
    placed: placed.map(({ icon_type, room }) => ({ icon_type, room: room.trim() })),
  }
}

// "7" → 7. Anything that can't be a plan id (abc, 0, 1.5, too large) → null, which the routes
// answer with 404: there's no such plan, whatever was typed.
export function planIdFrom(raw) {
  if (!/^[1-9]\d{0,9}$/.test(raw)) return null
  const id = Number(raw)
  return id <= INT_MAX ? id : null
}
