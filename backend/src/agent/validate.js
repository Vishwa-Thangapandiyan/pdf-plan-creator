// The harness's checks (issue #6): never trust the model's inputs. Every place_icon is checked
// here before it becomes a suggested icon. A refusal is a sentence for the *model*: it goes back
// as the tool's result, so the model can correct itself on its next turn.

import { ICON_TYPES } from '../icon-types.js'

// Checks one place_icon's inputs against the page the agent was shown.
// Returns { icon } when they're good, or { error } saying what to fix.
export function checkPlacement(args, { pageNumber, labels }) {
  const { icon_type, page = pageNumber, room, x, y } = args ?? {}

  // 1. A known icon type. The tool's enum says so too, but models don't always follow it.
  if (!ICON_TYPES.includes(icon_type)) {
    return {
      error: `${JSON.stringify(icon_type)} isn’t an icon type. Use one of: ${ICON_TYPES.join(', ')}. If none fits, call ask_user.`,
    }
  }

  // 2. The page it was shown, and no other: it has seen only this one.
  if (page !== pageNumber) {
    return {
      error: `You can only place icons on page ${pageNumber}, the page you were shown (you sent page ${JSON.stringify(page)}).`,
    }
  }

  // 3. x and y: numbers in percent, 0–100. Over 100 almost always means pixels.
  for (const [axis, value] of [
    ['x', x],
    ['y', y],
  ]) {
    if (typeof value !== 'number' || !Number.isFinite(value)) {
      return {
        error: `${axis} must be a number from 0 to 100 (you sent ${JSON.stringify(value)}).`,
      }
    }
    if (value < 0 || value > 100) {
      const hint = value > 100 ? ' It looks like pixels; use percent of the page instead.' : ''
      return {
        error: `${axis} is ${value}, but positions are percent from 0 to 100.${hint} The room label positions you were given use the same unit.`,
      }
    }
  }

  // 4. A room that is on this page. If it isn't, ask the person rather than guess.
  //    (A scanned page has no text to check against, so the picture has to do.)
  if (typeof room !== 'string' || !room.trim()) {
    return { error: 'Say which room the icon goes in, written as its label on the page.' }
  }
  if (labels.length > 0 && !labels.some((label) => sameRoom(label.text, room))) {
    return {
      error: `There’s no room called “${room.trim()}” on this page. Use a room label from the page, or call ask_user to ask which room was meant.`,
    }
  }

  return {
    icon: { icon_type, page_number: page, position_x: x, position_y: y, room: room.trim() },
  }
}

// "Living / Dining" is the label "LIVING / DINING", and "Kitchen" matches "KITCHEN 3.0 × 2.4":
// case and spacing don't matter, and the label may say more than the room name.
function sameRoom(labelText, room) {
  const plain = (text) => text.toUpperCase().replace(/\s+/g, ' ').trim()
  const [label, wanted] = [plain(labelText), plain(room)]
  return label === wanted || (wanted.length >= 3 && label.includes(wanted))
}
