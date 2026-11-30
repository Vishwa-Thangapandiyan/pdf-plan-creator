import { describe, it, expect } from 'vitest'
import { snap } from '../snap'

const others = [
  { x: 100, y: 200 },
  { x: 300, y: 205 },
]

describe('snap', () => {
  it('snaps onto another icon’s line across or down when within 6px, and says which', () => {
    expect(snap({ x: 104, y: 400 }, others)).toEqual({ x: 100, y: 400, guideX: 100, guideY: null })
    expect(snap({ x: 500, y: 196 }, others)).toEqual({ x: 500, y: 200, guideX: null, guideY: 200 })
  })

  it('snaps both ways at once', () => {
    expect(snap({ x: 298, y: 199 }, others)).toEqual({ x: 300, y: 200, guideX: 300, guideY: 200 })
  })

  it('picks the nearest line when two are close', () => {
    expect(snap({ x: 0, y: 204 }, others).y).toBe(205)
  })

  it('leaves the position alone when nothing is near, or there are no other icons', () => {
    expect(snap({ x: 200, y: 300 }, others)).toEqual({ x: 200, y: 300, guideX: null, guideY: null })
    expect(snap({ x: 100, y: 200 }, [])).toMatchObject({ x: 100, y: 200, guideX: null })
  })
})
