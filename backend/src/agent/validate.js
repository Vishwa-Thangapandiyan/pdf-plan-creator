// The harness's checks (issue #6): never trust the model's inputs. Every place_icon is checked
// here before it becomes a suggested icon. A refusal is a sentence for the *model*: it goes back
// as the tool's result, so the model can correct itself on its next turn.

import { ICON_TYPES } from '../icon-types.js'
import { findRoom, roomLabels } from './rooms.js'

export const LOCATION_MAX = 60 // "where in the room" is a few words, not a paragraph

// How far (percent of the page) an icon may be from the label of the room it names. Measured on
// the sample plans: the farthest corner of any room is 33 from its label (the duplex's open
// terrace), so a right answer is never refused, and an icon thrown across the page is.
export const ROOM_REACH = 35

// The message for a page number the plan doesn't have. The loop's look_at_page uses it too.
export function noSuchPage(page, pageCount) {
  return `There’s no page ${JSON.stringify(page)}: this plan has pages 1 to ${pageCount}.`
}

// Checks one place_icon's inputs against the pages the agent has seen.
//   seen:      Map of page number → that page's labels, for every page the model has seen
//   pageCount: how many pages the plan has
//   canLook:   false when the model has no look_at_page tool (the SDK comparison, loop-sdk.js)
//   iconTypes: the icon types it may use: the 22, then your own (#29)
//   canMake:   true when it has create_icon_type, so an unknown type can be made
// Returns { icon } when they're good, or { error } saying what to fix.
export function checkPlacement(
  args,
  { seen, pageCount, canLook = true, iconTypes = ICON_TYPES, canMake = false },
) {
  // a model that leaves the page out means the only page it has seen, if there is just one
  const only = seen.size === 1 ? [...seen.keys()][0] : undefined
  const { icon_type, page = only, room, location, x, y } = args ?? {}

  // 1. A known icon type. The tool's enum says so too, but models don't always follow it.
  if (!iconTypes.includes(icon_type)) {
    const next = canMake ? 'make one with create_icon_type' : 'call ask_user'
    return {
      error: `${JSON.stringify(icon_type)} isn’t an icon type. Use one of: ${iconTypes.join(', ')}. If none fits, ${next}.`,
    }
  }

  // 2. A page it has seen: it can't place an icon on a drawing it hasn't looked at.
  if (!seen.has(page)) {
    const pages = [...seen.keys()].join(' and ')
    if (!Number.isInteger(page) || page < 1 || page > pageCount) {
      return { error: noSuchPage(page, pageCount) }
    }
    if (!canLook) {
      return {
        error: `You can only place icons on page ${pages}, the page you were shown (you sent page ${page}).`,
      }
    }
    return {
      error: `You haven’t seen page ${page} yet. Call look_at_page for page ${page}, and place the icon once you’ve seen it.`,
    }
  }
  const labels = seen.get(page)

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

  // 4. A room that is on that page. If it isn't, ask the person rather than guess.
  //    (A scanned page has no text to check against, so the picture has to do.)
  if (typeof room !== 'string' || !room.trim()) {
    return { error: 'Say which room the icon goes in, written as its label on the page.' }
  }
  const rooms = roomLabels(labels)
  let name = room.trim()
  if (rooms.length > 0) {
    const found = findRoom(rooms, name)
    if (found.matches?.length > 1) {
      const names = found.matches.map((label) => label.text).join(', ')
      return {
        error: `“${name}” could be any of: ${names}. Use one of those labels exactly, or call ask_user to ask which was meant.`,
      }
    }
    if (!found.room) {
      return {
        error: `There’s no room called “${name}” on page ${page}. Use a room label from that page, or call ask_user to ask which room was meant.`,
      }
    }
    name = found.room // as printed on the plan, so the person sees the same words

    // 4b. Near that room: naming the kitchen but placing the icon in the far corner of the
    //     page is a guess, and the spec says to ask rather than place an icon at random.
    const far = Math.hypot(x - found.label.x, y - found.label.y)
    if (far > ROOM_REACH) {
      const [lx, ly] = [Math.round(found.label.x), Math.round(found.label.y)]
      return {
        error: `${name} is labelled at x ${lx}, y ${ly}, but you placed the icon at x ${x}, y ${y}, too far away to be in that room. Place it inside ${name}, or call ask_user if you can’t tell where it is.`,
      }
    }
  }

  // 5. Where in the room (optional): a few words of free text. The room was checked above;
  //    this only describes the spot, so it is checked for type and length, not against the page.
  let spot = null
  if (location !== undefined && location !== null) {
    if (typeof location !== 'string') {
      return {
        error: `location must be a few words of text (you sent ${JSON.stringify(location)}).`,
      }
    }
    spot = location.trim() || null
    if (spot && spot.length > LOCATION_MAX) {
      return {
        error: `Keep location to ${LOCATION_MAX} characters, like "at the entrance" (yours has ${spot.length}).`,
      }
    }
  }

  return {
    icon: {
      icon_type,
      page_number: page,
      position_x: x,
      position_y: y,
      room: name,
      location: spot,
    },
  }
}
