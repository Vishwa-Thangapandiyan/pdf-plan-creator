import { describe, it, expect } from 'vitest'
import { useIconHistory } from '../icon-history'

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

  it('does nothing on undo or redo with no history', () => {
    const history = loaded()
    history.undo()
    history.redo()
    expect(history.icons.value).toHaveLength(2)
  })
})
