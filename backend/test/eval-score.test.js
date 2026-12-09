import { describe, it, expect } from 'vitest'
import { roomAt, scoreCase } from '../evals/score.mjs'

const rooms = [
  { name: 'KITCHEN', box: [53, 45, 74, 71] },
  { name: 'LIVING / DINING', box: [25, 45, 53, 88] },
]
const at = (icon_type, x, y) => ({ icon_type, page_number: 1, position_x: x, position_y: y })
const result = (suggestions, question = null) => ({ suggestions, question })
const kitchenTv = { page: 1, expect: [{ icon_type: 'tv', rooms: ['KITCHEN'] }] }
const roomsOn = (page) => (page === 1 ? rooms : upstairs)
const upstairs = [{ name: 'HOME OFFICE', box: [10, 10, 40, 40] }]

describe('scoreCase', () => {
  it('passes a placement inside the right room’s box', () => {
    const score = scoreCase(kitchenTv, result([at('tv', 63, 58)]), roomsOn)
    expect(score).toMatchObject({ pass: true, why: 'all placed right' })
    expect(score.placed[0]).toMatchObject({ landed: 'KITCHEN', right: true })
  })

  it('fails one in another room, whatever room name the model wrote', () => {
    const score = scoreCase(kitchenTv, result([{ ...at('tv', 40, 60), room: 'KITCHEN' }]), roomsOn)
    expect(score).toMatchObject({ pass: false, why: 'missing tv in KITCHEN' })
    expect(score.placed[0].landed).toBe('LIVING / DINING')
  })

  it('fails the wrong icon type, and anything placed beyond what was asked', () => {
    expect(scoreCase(kitchenTv, result([at('sofa', 63, 58)]), roomsOn).pass).toBe(false)
    expect(
      scoreCase(kitchenTv, result([at('tv', 63, 58), at('sofa', 40, 60)]), roomsOn),
    ).toMatchObject({ pass: false, why: 'extra: sofa in LIVING / DINING' })
  })

  it('accepts any of the rooms a case allows, and needs one placement per expected icon', () => {
    const either = {
      page: 1,
      expect: [{ icon_type: 'parking', rooms: ['KITCHEN', 'LIVING / DINING'] }],
    }
    expect(scoreCase(either, result([at('parking', 40, 60)]), roomsOn).pass).toBe(true)
    const two = { page: 1, expect: [kitchenTv.expect[0], kitchenTv.expect[0]] }
    expect(scoreCase(two, result([at('tv', 63, 58)]), roomsOn).pass).toBe(false)
  })

  it('says when it asked instead of placing what it could', () => {
    expect(scoreCase(kitchenTv, result([], 'Which kitchen?'), roomsOn).why).toBe(
      'missing tv in KITCHEN (it asked instead)',
    )
  })

  it('passes an "ask" case only on a question with nothing placed', () => {
    const ask = { page: 1, expect: 'ask' }
    expect(scoreCase(ask, result([], 'I can’t find a gym.'), roomsOn).pass).toBe(true)
    expect(scoreCase(ask, result([at('tv', 63, 58)], 'Also, where?'), roomsOn).why).toBe(
      'placed icons instead of asking',
    )
    expect(scoreCase(ask, result([]), roomsOn).why).toBe('neither placed nor asked')
  })
})

describe('scoreCase across pages (issue #21)', () => {
  const office = { page: 1, expect: [{ icon_type: 'tv', rooms: ['HOME OFFICE'], page: 2 }] }
  const onPage = (page, x, y) => ({ ...at('tv', x, y), page_number: page })

  it('passes an icon in the right room of the page the case names', () => {
    expect(scoreCase(office, result([onPage(2, 20, 20)]), roomsOn).pass).toBe(true)
  })

  it('fails the same spot on the wrong page, naming the page', () => {
    const score = scoreCase(office, result([onPage(1, 20, 20)]), roomsOn)
    expect(score.why).toBe('missing tv in HOME OFFICE on page 2')
    const extra = scoreCase(kitchenTv, result([at('tv', 63, 58), onPage(2, 20, 20)]), roomsOn)
    expect(extra.why).toBe('extra: tv in HOME OFFICE on page 2')
  })
})

describe('roomAt', () => {
  it('names the room a point falls in, or nothing', () => {
    expect(roomAt(rooms, 63, 58).name).toBe('KITCHEN')
    expect(roomAt(rooms, 5, 5)).toBeNull()
  })

  it('uses a room’s real shape when it has one: an L-shaped room doesn’t claim the corner (#26)', () => {
    // an L: the whole box but the top-right quarter, which is the bath
    const lShaped = [
      {
        name: 'LIVING ROOM',
        box: [0, 0, 50, 50],
        polygon: [
          [0, 0],
          [25, 0],
          [25, 25],
          [50, 25],
          [50, 50],
          [0, 50],
        ],
      },
      { name: 'BATHROOM', box: [25, 0, 50, 25] },
    ]
    expect(roomAt(lShaped, 10, 40).name).toBe('LIVING ROOM')
    expect(roomAt(lShaped, 40, 10).name).toBe('BATHROOM') // in the L's box, not in the L
    expect(roomAt(lShaped, 60, 10)).toBeNull()
    const sofa = { page: 1, expect: [{ icon_type: 'sofa', rooms: ['LIVING ROOM'] }] }
    const on = () => lShaped
    expect(scoreCase(sofa, result([at('sofa', 10, 40)]), on).pass).toBe(true)
    expect(scoreCase(sofa, result([at('sofa', 40, 10)]), on).pass).toBe(false)
  })

  it('passes an icon type it made, when the case asks for one (#29)', () => {
    const piano = { page: 1, expect: [{ made: 'piano', rooms: ['LIVING / DINING'] }] }
    const made = [{ key: 'grand_piano', label: 'Grand piano', short: 'GP' }]
    const placed = [at('grand_piano', 40, 60)]
    expect(scoreCase(piano, { ...result(placed), newIconTypes: made }, roomsOn)).toMatchObject({
      pass: true,
    })
    // placed a type that wasn't made in this run: not what was asked
    expect(scoreCase(piano, result([at('sofa', 40, 60)]), roomsOn).why).toBe(
      'missing a new “piano” type in LIVING / DINING',
    )
  })

  it('fails a case that made an icon type it didn’t need (a couch is a sofa)', () => {
    const couch = { page: 1, expect: [{ icon_type: 'sofa', rooms: ['LIVING / DINING'] }] }
    const made = [{ key: 'couch', label: 'Couch', short: 'COU' }]
    const score = scoreCase(couch, { ...result([at('sofa', 40, 60)]), newIconTypes: made }, roomsOn)
    expect(score).toMatchObject({ pass: false, why: 'made an icon type it didn’t need: Couch' })
  })
})
