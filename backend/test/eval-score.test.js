import { describe, it, expect } from 'vitest'
import { roomAt, scoreCase } from '../evals/score.mjs'

const rooms = [
  { name: 'KITCHEN', box: [53, 45, 74, 71] },
  { name: 'LIVING / DINING', box: [25, 45, 53, 88] },
]
const at = (icon_type, x, y) => ({ icon_type, page_number: 1, position_x: x, position_y: y })
const result = (suggestions, question = null) => ({ suggestions, question })
const kitchenTv = { expect: [{ icon_type: 'tv', rooms: ['KITCHEN'] }] }

describe('scoreCase', () => {
  it('passes a placement inside the right room’s box', () => {
    const score = scoreCase(kitchenTv, result([at('tv', 63, 58)]), rooms)
    expect(score).toMatchObject({ pass: true, why: 'all placed right' })
    expect(score.placed[0]).toMatchObject({ landed: 'KITCHEN', right: true })
  })

  it('fails one in another room, whatever room name the model wrote', () => {
    const score = scoreCase(kitchenTv, result([{ ...at('tv', 40, 60), room: 'KITCHEN' }]), rooms)
    expect(score).toMatchObject({ pass: false, why: 'missing tv in KITCHEN' })
    expect(score.placed[0].landed).toBe('LIVING / DINING')
  })

  it('fails the wrong icon type, and anything placed beyond what was asked', () => {
    expect(scoreCase(kitchenTv, result([at('sofa', 63, 58)]), rooms).pass).toBe(false)
    expect(
      scoreCase(kitchenTv, result([at('tv', 63, 58), at('sofa', 40, 60)]), rooms),
    ).toMatchObject({ pass: false, why: 'extra: sofa in LIVING / DINING' })
  })

  it('accepts any of the rooms a case allows, and needs one placement per expected icon', () => {
    const either = { expect: [{ icon_type: 'parking', rooms: ['KITCHEN', 'LIVING / DINING'] }] }
    expect(scoreCase(either, result([at('parking', 40, 60)]), rooms).pass).toBe(true)
    const two = { expect: [kitchenTv.expect[0], kitchenTv.expect[0]] }
    expect(scoreCase(two, result([at('tv', 63, 58)]), rooms).pass).toBe(false)
  })

  it('says when it asked instead of placing what it could', () => {
    expect(scoreCase(kitchenTv, result([], 'Which kitchen?'), rooms).why).toBe(
      'missing tv in KITCHEN (it asked instead)',
    )
  })

  it('passes an "ask" case only on a question with nothing placed', () => {
    const ask = { expect: 'ask' }
    expect(scoreCase(ask, result([], 'I can’t find a gym.'), rooms).pass).toBe(true)
    expect(scoreCase(ask, result([at('tv', 63, 58)], 'Also, where?'), rooms).why).toBe(
      'placed icons instead of asking',
    )
    expect(scoreCase(ask, result([]), rooms).why).toBe('neither placed nor asked')
  })
})

describe('roomAt', () => {
  it('names the room a point falls in, or nothing', () => {
    expect(roomAt(rooms, 63, 58).name).toBe('KITCHEN')
    expect(roomAt(rooms, 5, 5)).toBeNull()
  })
})
