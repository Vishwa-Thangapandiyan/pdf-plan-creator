import { describe, it, expect, vi } from 'vitest'
import { createSamplePlan, deletePlan, fetchPlan, listPlans, renamePlan, savePlan } from '../plans'

const reply = (status, body) =>
  vi.fn(() => Promise.resolve({ ok: status < 400, status, json: () => Promise.resolve(body) }))

describe('fetchPlan', () => {
  it('returns the plan the API sends', async () => {
    const fetchMock = reply(200, { id: 7, name: 'Sai Residency' })
    await expect(fetchPlan(7, fetchMock)).resolves.toEqual({ id: 7, name: 'Sai Residency' })
    expect(fetchMock).toHaveBeenCalledWith('/api/plans/7')
  })

  it('throws the API’s own sentence, with the status', async () => {
    const fetchMock = reply(404, { error: 'There’s no plan 7. It may have been deleted.' })
    await expect(fetchPlan(7, fetchMock)).rejects.toMatchObject({
      message: 'There’s no plan 7. It may have been deleted.',
      status: 404,
    })
  })

  it('names the status when the reply isn’t JSON', async () => {
    const fetchMock = vi.fn(() =>
      Promise.resolve({ ok: false, status: 502, json: () => Promise.reject(new SyntaxError()) }),
    )
    await expect(fetchPlan(7, fetchMock)).rejects.toMatchObject({
      message: 'The server answered 502. Try again.',
      status: 502,
    })
  })

  it('says the server isn’t answering when the request fails', async () => {
    const fetchMock = vi.fn(() => Promise.reject(new TypeError('Failed to fetch')))
    await expect(fetchPlan(7, fetchMock)).rejects.toMatchObject({ status: 0 })
  })

  it('keeps an odd id inside the address', async () => {
    const fetchMock = reply(404, { error: 'There’s no plan a/b.' })
    await fetchPlan('a/b', fetchMock).catch(() => {})
    expect(fetchMock).toHaveBeenCalledWith('/api/plans/a%2Fb')
  })
})

describe('the other plan calls', () => {
  it('lists the plans', async () => {
    const fetchMock = reply(200, [{ id: 1 }])
    await expect(listPlans(fetchMock)).resolves.toEqual([{ id: 1 }])
    expect(fetchMock).toHaveBeenCalledWith('/api/plans')
  })

  it('makes a plan from the sample', async () => {
    const fetchMock = reply(201, { id: 9 })
    await expect(createSamplePlan(fetchMock)).resolves.toEqual({ id: 9 })
    expect(fetchMock).toHaveBeenCalledWith('/api/plans/sample', { method: 'POST' })
  })

  it('saves the name and only the stored fields of each icon', async () => {
    const fetchMock = reply(200, { id: 7 })
    const icon = { key: 'new-1', page_number: 1, icon_type: 'tv', position_x: 5, position_y: 6 }
    await savePlan(7, { name: 'Sai', icons: [icon] }, fetchMock)
    const [url, options] = fetchMock.mock.calls[0]
    expect(url).toBe('/api/plans/7')
    expect(options.method).toBe('PUT')
    expect(JSON.parse(options.body)).toEqual({
      name: 'Sai',
      icons: [{ page_number: 1, icon_type: 'tv', position_x: 5, position_y: 6 }],
    })
  })

  it('renames by sending the plan’s own icons back unchanged', async () => {
    const icons = [{ id: 3, page_number: 2, icon_type: 'sofa', position_x: 1, position_y: 2 }]
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce({ ok: true, status: 200, json: () => Promise.resolve({ icons }) })
      .mockResolvedValueOnce({ ok: true, status: 200, json: () => Promise.resolve({ id: 7 }) })
    await renamePlan(7, 'New name', fetchMock)
    expect(JSON.parse(fetchMock.mock.calls[1][1].body)).toEqual({
      name: 'New name',
      icons: [{ page_number: 2, icon_type: 'sofa', position_x: 1, position_y: 2 }],
    })
  })

  it('deletes, with nothing to read back', async () => {
    const fetchMock = vi.fn(() => Promise.resolve({ ok: true, status: 204 }))
    await expect(deletePlan(7, fetchMock)).resolves.toBeNull()
    expect(fetchMock).toHaveBeenCalledWith('/api/plans/7', { method: 'DELETE' })
  })

  it('says the server isn’t answering when the request can’t be sent', async () => {
    const fetchMock = vi.fn(() => Promise.reject(new TypeError('Failed to fetch')))
    await expect(listPlans(fetchMock)).rejects.toMatchObject({ status: 0 })
  })
})
