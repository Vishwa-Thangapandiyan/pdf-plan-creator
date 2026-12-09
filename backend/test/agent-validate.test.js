import { describe, it, expect } from 'vitest'
import { ICON_TYPES } from '../src/icon-types.js'
import { checkPlacement } from '../src/agent/validate.js'

const labels = [
  { text: 'KITCHEN', x: 63.7, y: 58.1 },
  { text: 'LIVING / DINING', x: 39.3, y: 60.8 },
  { text: 'BEDROOM 1', x: 17.2, y: 26.1 },
  { text: 'BEDROOM 2', x: 52.1, y: 26.1 },
  { text: 'SCALE', x: 85, y: 88 },
]
// a 3-page plan where the model has seen only page 1, the one on screen
const page = { seen: new Map([[1, labels]]), pageCount: 3 }
const good = { icon_type: 'fire_extinguisher', page: 1, room: 'KITCHEN', x: 65, y: 60 }
const refusal = (args) => checkPlacement(args, page).error

describe('checkPlacement', () => {
  it('turns good inputs into a suggested icon', () => {
    expect(checkPlacement(good, page)).toEqual({
      icon: {
        icon_type: 'fire_extinguisher',
        page_number: 1,
        position_x: 65,
        position_y: 60,
        room: 'KITCHEN',
        location: null,
      },
    })
  })

  it('keeps where in the room, trimmed, and treats a blank one as none', () => {
    const at = (location) => checkPlacement({ ...good, location }, page).icon.location
    expect(at('  at the entrance ')).toBe('at the entrance')
    expect(at('   ')).toBeNull()
    expect(at(null)).toBeNull()
  })

  it('refuses a location that isn’t text or runs past 60 characters', () => {
    expect(refusal({ ...good, location: 3 })).toBe(
      'location must be a few words of text (you sent 3).',
    )
    expect(refusal({ ...good, location: 'x'.repeat(61) })).toBe(
      'Keep location to 60 characters, like "at the entrance" (yours has 61).',
    )
  })

  it('takes the page shown when the model leaves the page out, and the edges 0 and 100', () => {
    const { page: _, ...noPage } = good
    const corner = { seen: new Map([[1, [{ text: 'PORCH', x: 10, y: 90 }]]]), pageCount: 1 }
    expect(checkPlacement({ ...noPage, room: 'PORCH', x: 0, y: 100 }, corner).icon).toMatchObject({
      page_number: 1,
      position_x: 0,
      position_y: 100,
    })
  })

  it('refuses an icon placed far from the room it names, and keeps one at the edge of reach', () => {
    // KITCHEN is labelled at 63.7, 58.1; 35 is the farthest an icon may be from its label
    expect(refusal({ ...good, x: 10, y: 10 })).toBe(
      'KITCHEN is labelled at x 64, y 58, but you placed the icon at x 10, y 10, too far away ' +
        'to be in that room. Place it inside KITCHEN, or call ask_user if you can’t tell where it is.',
    )
    expect(refusal({ ...good, x: 63.7 + 35, y: 58.1 })).toBeUndefined()
    expect(refusal({ ...good, x: 63.7 - 35.1, y: 58.1 })).toMatch(/too far away/)
  })

  it('refuses an icon type that isn’t one of the 22, naming them', () => {
    expect(refusal({ ...good, icon_type: 'gym_mat' })).toBe(
      `"gym_mat" isn’t an icon type. Use one of: ${ICON_TYPES.join(', ')}. If none fits, call ask_user.`,
    )
    expect(refusal({ ...good, icon_type: 'gym_mat' })).toContain('electrical_board')
    expect(refusal({ ...good, icon_type: undefined })).toMatch(/^undefined isn’t an icon type/)
  })

  it('refuses a page it hasn’t seen, telling it to look first', () => {
    expect(refusal({ ...good, page: 2 })).toBe(
      'You haven’t seen page 2 yet. Call look_at_page for page 2, and place the icon once you’ve seen it.',
    )
  })

  it('refuses a page the plan doesn’t have, or one that isn’t a whole number', () => {
    expect(refusal({ ...good, page: 7 })).toBe('There’s no page 7: this plan has pages 1 to 3.')
    expect(refusal({ ...good, page: '1' })).toBe('There’s no page "1": this plan has pages 1 to 3.')
  })

  it('says only the page shown when the model can’t look at others (the SDK comparison)', () => {
    expect(checkPlacement({ ...good, page: 2 }, { ...page, canLook: false }).error).toBe(
      'You can only place icons on page 1, the page you were shown (you sent page 2).',
    )
  })

  it('checks the room against the labels of the page it goes on', () => {
    const upstairs = [{ text: 'BEDROOM 3', x: 30, y: 40 }]
    const both = {
      seen: new Map([
        [1, labels],
        [2, upstairs],
      ]),
      pageCount: 3,
    }
    expect(
      checkPlacement({ ...good, page: 2, room: 'bedroom 3', x: 30, y: 45 }, both).icon,
    ).toMatchObject({
      page_number: 2,
      room: 'BEDROOM 3',
    })
    expect(checkPlacement({ ...good, page: 2 }, both).error).toBe(
      'There’s no room called “KITCHEN” on page 2. Use a room label from that page, or call ask_user to ask which room was meant.',
    )
  })

  it.each([
    [{ x: 640 }, 'x is 640, but positions are percent from 0 to 100. It looks like pixels'],
    [{ y: -3 }, 'y is -3, but positions are percent from 0 to 100. The room label'],
    [{ x: '65' }, 'x must be a number from 0 to 100 (you sent "65").'],
    [{ y: undefined }, 'y must be a number from 0 to 100 (you sent undefined).'],
    [{ x: Number.NaN }, 'x must be a number from 0 to 100 (you sent null).'],
  ])('refuses a position off the page or not a number: %j', (change, message) => {
    expect(refusal({ ...good, ...change })).toContain(message)
  })

  it('refuses a room that isn’t on the page, so the model asks instead of guessing', () => {
    expect(refusal({ ...good, room: 'GYM' })).toBe(
      'There’s no room called “GYM” on page 1. Use a room label from that page, or call ' +
        'ask_user to ask which room was meant.',
    )
    expect(refusal({ ...good, room: '  ' })).toMatch(/^Say which room/)
    expect(refusal({ ...good, room: 'KIT' })).toMatch(/no room called “KIT”/) // part of a word
    expect(refusal({ ...good, room: 'SCALE' })).toMatch(/no room called “SCALE”/) // title block
  })

  it('asks the model to choose when a name fits more than one room', () => {
    expect(refusal({ ...good, room: 'bedroom' })).toBe(
      '“bedroom” could be any of: BEDROOM 1, BEDROOM 2. Use one of those labels exactly, or ' +
        'call ask_user to ask which was meant.',
    )
  })

  it('matches room labels whatever their case and spacing', () => {
    expect(refusal({ ...good, room: 'Living  /  dining' })).toBeUndefined()
    expect(refusal({ ...good, room: 'bedroom 1', x: 20, y: 30 })).toBeUndefined()
    expect(refusal({ ...good, room: 'Living' })).toBeUndefined()
    // the suggestion names the room as the plan prints it
    expect(checkPlacement({ ...good, room: 'living' }, page).icon.room).toBe('LIVING / DINING')
  })

  it('accepts any room on a page with no text (a scan), where the picture is all there is', () => {
    expect(
      checkPlacement({ ...good, room: 'Hall' }, { seen: new Map([[1, []]]), pageCount: 1 }).icon,
    ).toBeTruthy()
  })
})
