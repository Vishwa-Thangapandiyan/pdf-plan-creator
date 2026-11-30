import { describe, it, expect } from 'vitest'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { ICON_TYPES } from '@/icon-types'
import { glyphSvg, symbolsFrom } from '../glyphs'

// The icon set (ADR 0004): the six icon types the API accepts, each drawn from its own symbol in
// the shared sprite, so the palette, the plan and the legend show the same picture. Safety icons
// follow IS 16451 (ISO 7010): fire-fighting equipment is white on a red square, first aid white
// on a green square.
// paths from the frontend folder, where the tests run
const sprite = readFileSync(resolve('public/icons.svg'), 'utf8')
const API_TYPES = ['kitchen_stove', 'parking', 'sofa', 'tv', 'fire_extinguisher', 'first_aid']

describe('the icon set', () => {
  it('has exactly the six icon types the API accepts', () => {
    expect(Object.keys(ICON_TYPES).sort()).toEqual([...API_TYPES].sort())
  })

  it('has a drawn symbol in the sprite for every icon type', () => {
    const symbols = symbolsFrom(sprite)
    for (const type of API_TYPES) expect.soft(symbols[type]).toMatch(/<(path|rect|circle)/)
  })

  it('draws the fire extinguisher white on a red square, and first aid white on green', () => {
    const symbols = symbolsFrom(sprite)
    expect(ICON_TYPES.fire_extinguisher).toMatchObject({ kind: 'red', group: 'safety' })
    expect(ICON_TYPES.first_aid).toMatchObject({ kind: 'green', group: 'safety' })
    expect(glyphSvg('fire_extinguisher', symbols.fire_extinguisher)).toMatch(
      /fill="#b3261e".*stroke="#fff"/s,
    )
    expect(glyphSvg('first_aid', symbols.first_aid)).toMatch(/fill="#1d7348".*stroke="#fff"/s)
  })

  it('keeps the colours in step with the design tokens', () => {
    const tokens = readFileSync(resolve('src/styles/tokens.css'), 'utf8')
    expect(tokens).toContain('--safety-red:#b3261e')
    expect(tokens).toContain('--safety-green:#1d7348')
  })
})
