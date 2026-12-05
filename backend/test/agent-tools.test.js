import { describe, it, expect } from 'vitest'
import { tools, placeIcon, askUser, lookAtPage } from '../src/agent/tools.js'
import { ICON_TYPES } from '../src/icon-types.js'

describe('the agent’s tools', () => {
  it('offers place_icon, look_at_page and ask_user, in the shape the chat API expects', () => {
    expect(tools.map((tool) => tool.function.name)).toEqual([
      'place_icon',
      'look_at_page',
      'ask_user',
    ])
    for (const tool of tools) {
      expect(tool.type).toBe('function')
      expect(tool.function.description.length).toBeGreaterThan(20)
      expect(tool.function.parameters.type).toBe('object')
    }
  })

  it('lets place_icon pick only the six icon types, from the same list as the database', () => {
    expect(placeIcon.function.parameters.properties.icon_type.enum).toBe(ICON_TYPES)
  })

  it('asks for every place_icon input, with x and y in percent and whole page numbers', () => {
    const { properties, required } = placeIcon.function.parameters
    expect(required).toEqual(['icon_type', 'page', 'room', 'x', 'y'])
    expect(properties.page).toMatchObject({ type: 'integer', minimum: 1 })
    for (const axis of ['x', 'y']) {
      expect(properties[axis]).toMatchObject({ type: 'number', minimum: 0, maximum: 100 })
      expect(properties[axis].description).toMatch(/centre.*percent.*Not pixels/s)
    }
  })

  it('tells the model to ask, naming the closest rooms, rather than guess', () => {
    expect(askUser.function.description).toMatch(/instead of placing/)
    expect(askUser.function.description).toMatch(/closest rooms/)
    expect(askUser.function.parameters.required).toEqual(['question'])
  })

  it('asks look_at_page for one whole page number', () => {
    expect(lookAtPage.function.parameters).toMatchObject({
      required: ['page'],
      properties: { page: { type: 'integer', minimum: 1 } },
    })
  })

  it('can be sent as JSON unchanged', () => {
    expect(JSON.parse(JSON.stringify(tools))).toEqual(tools)
  })
})
