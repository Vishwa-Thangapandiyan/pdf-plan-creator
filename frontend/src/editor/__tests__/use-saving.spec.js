import { describe, it, expect, vi, beforeEach } from 'vitest'
import { useIconHistory } from '../icon-history'

const api = vi.hoisted(() => ({ savePlan: vi.fn() }))
vi.mock('@/api/plans', () => api)
import { useSaving } from '../use-saving'

const PLAN = {
  id: 7,
  name: 'Sai Residency',
  updated_at: '2026-11-30T10:00:00Z',
  icons: [{ id: 1, page_number: 1, icon_type: 'sofa', position_x: 35, position_y: 45 }],
}
function loaded() {
  const history = useIconHistory()
  history.reset(PLAN.icons)
  const saving = useSaving({ planId: () => '7', history })
  saving.reset(PLAN)
  return { history, saving }
}
beforeEach(() => {
  api.savePlan.mockReset()
})

describe('useSaving', () => {
  it('starts saved, with nothing to say', () => {
    const { saving } = loaded()
    expect(saving.unsaved.value).toBe(false)
    expect(saving.status.value).toBeNull()
    expect(saving.name.value).toBe('Sai Residency')
  })

  it('counts an icon change or a new name as unsaved; undoing back counts as saved again', () => {
    const { history, saving } = loaded()
    history.move('saved-1', { x: 1, y: 1 })
    expect(saving.status.value).toBe('unsaved')
    history.undo()
    expect(saving.unsaved.value).toBe(false)
    saving.name.value = 'Sai Residency, final'
    expect(saving.unsaved.value).toBe(true)
  })

  it('saves the name and the icons as they are, then counts as saved', async () => {
    const { history, saving } = loaded()
    history.add({ page_number: 1, icon_type: 'tv', position_x: 5, position_y: 6 })
    api.savePlan.mockResolvedValue({ updated_at: '2026-12-01T09:00:00Z' })
    const pending = saving.save()
    expect(saving.status.value).toBe('saving')
    expect(await pending).toBe(true)
    expect(api.savePlan).toHaveBeenCalledWith('7', {
      name: 'Sai Residency',
      icons: history.icons.value,
    })
    expect(saving.status.value).toBe('saved')
    expect(saving.savedAt.value).toBeInstanceOf(Date)
    expect(saving.lastSaved.value).toBe('2026-12-01T09:00:00Z')
  })

  it('a change made while saving still counts as unsaved afterwards', async () => {
    const { history, saving } = loaded()
    history.move('saved-1', { x: 1, y: 1 })
    let finish
    api.savePlan.mockReturnValue(new Promise((resolve) => (finish = resolve)))
    const pending = saving.save()
    history.move('saved-1', { x: 2, y: 2 }) // moved again before the save came back
    finish({ updated_at: 'x' })
    await pending
    expect(saving.unsaved.value).toBe(true)
  })

  it('keeps the changes and says why when a save fails', async () => {
    const { history, saving } = loaded()
    history.move('saved-1', { x: 1, y: 1 })
    api.savePlan.mockRejectedValue(
      Object.assign(new Error('Give the plan a name.'), { status: 400 }),
    )
    expect(await saving.save()).toBe(false)
    expect(saving.status.value).toBe('failed')
    expect(saving.failed.value).toBe(
      'Couldn’t save. Give the plan a name. Your changes are still here.',
    )
    api.savePlan.mockRejectedValue(Object.assign(new Error('offline'), { status: 0 }))
    await saving.save()
    expect(saving.failed.value).toBe(
      'Couldn’t save: the server didn’t answer. Your changes are still here.',
    )
    expect(saving.unsaved.value).toBe(true)
  })

  it('says when it was last saved, or that a never-saved plan was created', async () => {
    const { saving } = loaded()
    expect(saving.since.value).toMatch(/^since it was saved (at \d\d:\d\d|on \d+ \w{3} 2026)$/)
    const fresh = loaded()
    fresh.saving.reset({ ...PLAN, created_at: PLAN.updated_at })
    expect(fresh.saving.since.value).toBe('since it was created')
  })

  it('doesn’t send a second save while one is under way', async () => {
    const { saving } = loaded()
    api.savePlan.mockReturnValue(new Promise(() => {}))
    saving.save()
    expect(await saving.save()).toBe(false)
    expect(api.savePlan).toHaveBeenCalledTimes(1)
  })

  it('leaves suggestions out: they are not changes, and Save doesn’t send them', async () => {
    const { history, saving } = loaded()
    const [key] = history.suggest([
      { page_number: 1, icon_type: 'tv', position_x: 40, position_y: 60, room: 'HALL' },
    ])
    expect(saving.unsaved.value).toBe(false)
    history.accept([key])
    expect(saving.unsaved.value).toBe(true)
    api.savePlan.mockResolvedValue({ updated_at: '2026-12-03T10:00:00Z' })
    await saving.save()
    expect(api.savePlan.mock.calls[0][1].icons.filter((i) => !i.suggested)).toHaveLength(2)
    expect(saving.unsaved.value).toBe(false)
  })
})
