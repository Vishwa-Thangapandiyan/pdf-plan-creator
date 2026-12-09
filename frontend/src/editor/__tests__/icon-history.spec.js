import { describe, it, expect } from 'vitest'
import { useIconHistory, where } from '../icon-history'

const SAVED = [
  { id: 4, plan_id: 7, page_number: 1, icon_type: 'sofa', position_x: 35, position_y: 45 },
  { id: 5, plan_id: 7, page_number: 2, icon_type: 'tv', position_x: 50, position_y: 72 },
]
const NEW = { page_number: 1, icon_type: 'first_aid', position_x: 10, position_y: 20 }

function loaded() {
  const history = useIconHistory()
  history.reset(SAVED)
  return history
}

describe('the icon history', () => {
  it('starts from the saved icons, keyed by their id, with nothing to undo', () => {
    const history = loaded()
    expect(history.icons.value[0]).toEqual({
      key: 'saved-4',
      page_number: 1,
      icon_type: 'sofa',
      position_x: 35,
      position_y: 45,
    })
    expect(history.canUndo.value).toBe(false)
    expect(history.canRedo.value).toBe(false)
  })

  it('adds, moves and removes icons, giving new icons their own key', () => {
    const history = loaded()
    const key = history.add(NEW)
    expect(key).toMatch(/^new-\d+$/)
    expect(history.add(NEW)).not.toBe(key)
    history.move(key, { x: 60, y: 61 })
    expect(history.icons.value.find((i) => i.key === key)).toMatchObject({
      position_x: 60,
      position_y: 61,
    })
    history.remove('saved-4')
    expect(history.icons.value.map((i) => i.key)).not.toContain('saved-4')
  })

  it('undoes and redoes each change in order', () => {
    const history = loaded()
    const key = history.add(NEW)
    history.move(key, { x: 60, y: 61 })
    history.undo()
    expect(history.icons.value.find((i) => i.key === key).position_x).toBe(10)
    history.undo()
    expect(history.icons.value).toHaveLength(2)
    expect(history.canUndo.value).toBe(false)
    history.redo()
    history.redo()
    expect(history.icons.value.find((i) => i.key === key).position_x).toBe(60)
    expect(history.canRedo.value).toBe(false)
  })

  it('forgets the redo steps once something new is changed', () => {
    const history = loaded()
    history.remove('saved-4')
    history.undo()
    history.remove('saved-5')
    expect(history.canRedo.value).toBe(false)
  })

  it('doesn’t record a move to where the icon already is, or changes to icons that don’t exist', () => {
    const history = loaded()
    history.move('saved-4', { x: 35, y: 45 })
    history.move('nope', { x: 1, y: 1 })
    history.remove('nope')
    expect(history.canUndo.value).toBe(false)
  })

  it('knows every icon type Undo or Redo can bring back, not only the ones shown (#29)', () => {
    const history = loaded()
    const key = history.add({ ...NEW, icon_type: 'piano' })
    history.remove(key)
    expect(history.icons.value.map((i) => i.icon_type)).toEqual(['sofa', 'tv'])
    expect([...history.typesKept.value].sort()).toEqual(['piano', 'sofa', 'tv'])
    history.reset(SAVED) // a fresh start (opening the plan again) forgets it
    expect([...history.typesKept.value].sort()).toEqual(['sofa', 'tv'])
  })

  it('does nothing on undo or redo with no history', () => {
    const history = loaded()
    history.undo()
    history.redo()
    expect(history.icons.value).toHaveLength(2)
  })

  describe('suggested icons from the agent', () => {
    const fromAgent = [
      {
        page_number: 1,
        icon_type: 'fire_extinguisher',
        position_x: 65,
        position_y: 60,
        room: 'KITCHEN',
        location: 'at the entrance',
      },
      { page_number: 1, icon_type: 'tv', position_x: 40, position_y: 60, room: 'LIVING / DINING' },
    ]

    it('a moved suggestion drops the agent’s room and spot, which no longer describe it', () => {
      const history = loaded()
      const [key] = history.suggest(fromAgent)
      history.move(key, { x: 20, y: 30 })
      expect(history.icons.value.find((i) => i.key === key)).toMatchObject({
        position_x: 20,
        position_y: 30,
        room: null,
        location: null,
        suggested: true,
      })
    })

    it('adds a whole reply as one change, marked as suggested with its room and spot', () => {
      const history = loaded()
      const keys = history.suggest(fromAgent)
      expect(keys).toHaveLength(2)
      expect(history.icons.value.slice(2)).toEqual([
        { key: keys[0], ...fromAgent[0], suggested: true },
        { key: keys[1], ...fromAgent[1], location: null, suggested: true },
      ])
      history.undo() // one undo takes back the whole reply
      expect(history.icons.value).toHaveLength(2)
    })

    it('accepts suggestions into ordinary icons, and undo puts them back as suggestions', () => {
      const history = loaded()
      const [first, second] = history.suggest(fromAgent)
      history.accept([first])
      expect(history.icons.value.find((i) => i.key === first)).toEqual({
        key: first,
        page_number: 1,
        icon_type: 'fire_extinguisher',
        position_x: 65,
        position_y: 60,
      })
      expect(history.icons.value.find((i) => i.key === second).suggested).toBe(true)
      history.undo()
      expect(history.icons.value.find((i) => i.key === first).suggested).toBe(true)
    })

    it('rejects several at once in one change, and ignores keys it doesn’t have', () => {
      const history = loaded()
      const keys = history.suggest(fromAgent)
      history.removeAll(keys)
      expect(history.icons.value).toHaveLength(2)
      history.undo()
      expect(history.icons.value).toHaveLength(4)
      const before = history.icons.value
      history.removeAll(['nope'])
      history.accept(['saved-4']) // not a suggestion: nothing to accept
      history.suggest([])
      expect(history.icons.value).toBe(before)
    })
  })
})

describe('where', () => {
  it('names the room, then where in it when the agent said', () => {
    expect(where({ room: 'KITCHEN', location: 'at the entrance' })).toBe(
      'KITCHEN · at the entrance',
    )
    expect(where({ room: 'KITCHEN', location: null })).toBe('KITCHEN')
  })
})
