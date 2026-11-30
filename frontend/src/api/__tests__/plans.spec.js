import { describe, it, expect, vi } from 'vitest'
import { fetchPlan } from '../plans'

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
