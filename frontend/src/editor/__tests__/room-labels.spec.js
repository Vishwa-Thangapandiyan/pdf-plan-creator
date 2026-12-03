import { describe, it, expect } from 'vitest'
import { roomLabels } from '../room-labels'

const at = (text) => ({ text, x: 10, y: 10 })

describe('roomLabels', () => {
  it('keeps room names and leaves out the title block, as on the sample plan', () => {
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
})
