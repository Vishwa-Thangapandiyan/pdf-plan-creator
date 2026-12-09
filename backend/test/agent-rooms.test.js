import { describe, it, expect } from 'vitest'
import { findRoom, roomLabels } from '../src/agent/rooms.js'

const at = (text) => ({ text, x: 10, y: 10 })

describe('roomLabels', () => {
  it('keeps room labels and leaves out the title block, as on the sample plan', () => {
    const page = [
      'BEDROOM 1',
      'KITCHEN',
      'LIVING / DINING',
      'MAIN ENTRANCE',
      'GROUND FLOOR PLAN',
      'PROJECT',
      '2BHK RESIDENCE',
      'NOTE',
      'ALL DIMENSIONS IN MM',
      'SCALE',
      'SHEET',
      '1 OF 2',
      'IS 962 CONVENTIONS',
      'Drawing No.',
    ].map(at)
    expect(roomLabels(page).map((label) => label.text)).toEqual([
      'BEDROOM 1',
      'KITCHEN',
      'LIVING / DINING',
      'MAIN ENTRANCE',
      '2BHK RESIDENCE',
    ])
  })

  it('lists a room printed twice once', () => {
    expect(roomLabels([at('TOILET'), at('Toilet')])).toEqual([at('TOILET')])
  })

  it('leaves out a title-block value printed just below its field name, like the project name', () => {
    const page = [
      { text: 'KITCHEN', x: 63.7, y: 58.1 },
      { text: 'UTILITY', x: 63.7, y: 77 }, // below KITCHEN, but KITCHEN isn't a field name
      { text: 'PROJECT', x: 80.8, y: 73.2 },
      { text: '2BHK RESIDENCE', x: 84.3, y: 75.4 },
      { text: 'CLIENT', x: 20, y: 90 },
      { text: 'MR SHARMA', x: 22, y: 92 },
      { text: 'MAIN ENTRANCE', x: 38.3, y: 93.6 }, // further from CLIENT than its value
    ]
    expect(roomLabels(page).map((label) => label.text)).toEqual([
      'KITCHEN',
      'UTILITY',
      'MAIN ENTRANCE',
    ])
  })
})

describe('findRoom', () => {
  const rooms = ['KITCHEN', 'LIVING / DINING', 'BEDROOM 1', 'BEDROOM 2'].map(at)
  it('finds a room by its label or a whole word of it, in any case', () => {
    expect(findRoom(rooms, 'kitchen')).toMatchObject({
      room: 'KITCHEN',
      label: { text: 'KITCHEN' },
    })
    expect(findRoom(rooms, 'Dining')).toMatchObject({ room: 'LIVING / DINING' })
    expect(findRoom(rooms, 'bedroom 2')).toMatchObject({ room: 'BEDROOM 2' })
  })
  it('gives every match when a name fits none or several', () => {
    expect(findRoom(rooms, 'BED')).toEqual({ matches: [] })
    expect(findRoom(rooms, 'bedroom').matches.map((label) => label.text)).toEqual([
      'BEDROOM 1',
      'BEDROOM 2',
    ])
  })
})
