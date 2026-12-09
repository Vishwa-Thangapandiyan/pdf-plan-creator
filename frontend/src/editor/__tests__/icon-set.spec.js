import { describe, it, expect } from 'vitest'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { ICON_GROUPS, ICON_TYPES, addIconTypes } from '@/icon-types'
import { glyphSvg, symbolsFrom } from '../glyphs'
// the server's table for the exported PDF (#24): plain JavaScript, so the test can import it
import { PICTURES } from '../../../../backend/src/icon-pictures.js'

// The icon set (ADR 0004): the 22 icon types the API accepts, each drawn from its own symbol in
// the shared sprite, so the palette, the plan and the legend show the same picture. Safety icons
// follow IS 16451 (ISO 7010): fire-fighting equipment and alarms are white on a red square, first
// aid and escape white on a green square.
// paths from the frontend folder, where the tests run
const sprite = readFileSync(resolve('public/icons.svg'), 'utf8')
const quoted = (file) =>
  [...readFileSync(resolve(file), 'utf8').matchAll(/'([a-z_]+)'/g)].map((m) => m[1])
const API_TYPES = quoted('../backend/src/icon-types.js') // the server's list
const DB_TYPES = quoted('../backend/migrations/003_more_icon_types.sql') // the database's CHECK
// the icon_types table (#29) seeds the 22 with their labels: ('sofa', 'Sofa', true)
const SEEDED = [
  ...readFileSync(resolve('../backend/migrations/004_icon_types_table.sql'), 'utf8').matchAll(
    /\('([a-z_]+)', '([^']+)', true\)/g,
  ),
].map((m) => [m[1], m[2]])

describe('the icon set', () => {
  it('has exactly the 22 icon types the API and the database accept, in the same order', () => {
    expect(API_TYPES).toHaveLength(22)
    expect(Object.keys(ICON_TYPES)).toEqual(API_TYPES)
    expect(DB_TYPES).toEqual(API_TYPES)
  })

  it('seeds the icon_types table with the same 22 and the same labels', () => {
    // the labels matter: making "sofa" must find the built-in Sofa, not make a second one
    expect(SEEDED).toEqual(Object.entries(ICON_TYPES).map(([key, { label }]) => [key, label]))
  })

  it('draws each type in the exported PDF as the editor does: same symbol, colour, line (#24)', () => {
    const editor = Object.fromEntries(
      Object.entries(ICON_TYPES).map(([key, { symbol, kind, bold }]) => [
        key,
        bold ? { symbol, kind, bold } : { symbol, kind },
      ]),
    )
    expect(PICTURES).toEqual(editor)
  })

  it('never lets one of your own icon types replace one of the 22 (#29)', () => {
    addIconTypes([{ key: 'sofa', label: 'Couch', short: 'CO' }])
    expect(ICON_TYPES.sofa.label).toBe('Sofa')
  })

  it('gives each icon type its own symbol, label and palette heading', () => {
    const all = Object.values(ICON_TYPES)
    expect(new Set(all.map((t) => t.symbol)).size).toBe(22)
    expect(new Set(all.map((t) => t.label)).size).toBe(22)
    const groups = ICON_GROUPS.map((g) => g.id)
    for (const t of all) expect(groups).toContain(t.group)
  })

  it('draws only safety signs as tiles: alarms red, escape green, the rest as ink', () => {
    const kinds = (kind) => Object.keys(ICON_TYPES).filter((t) => ICON_TYPES[t].kind === kind)
    expect(kinds('red')).toEqual(['fire_extinguisher', 'fire_alarm', 'smoke_detector'])
    expect(kinds('green')).toEqual(['first_aid', 'emergency_exit', 'assembly_point'])
    expect(kinds('ink')).toHaveLength(16)
  })

  it('draws the first aid cross bolder than the other signs', () => {
    const symbols = symbolsFrom(sprite)
    expect(glyphSvg('first_aid', symbols.first_aid)).toContain('stroke-width="3"')
    expect(glyphSvg('emergency_exit', symbols.emergency_exit)).toContain('stroke-width="2"')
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
