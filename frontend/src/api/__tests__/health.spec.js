import { describe, it, expect } from 'vitest'
import { describeHealth, fetchHealth } from '../health'

const fakeFetch = (body) => () => Promise.resolve({ json: () => Promise.resolve(body) })

describe('describeHealth', () => {
  it('says both are up when the API reports ok', () => {
    expect(describeHealth({ status: 'ok', database: 'connected' })).toEqual({
      state: 'ok',
      text: 'Server running · database connected',
    })
  })

  it('names the database and how to start it when it is unreachable', () => {
    const h = describeHealth({ status: 'degraded', database: 'unreachable' })
    expect(h.state).toBe('degraded')
    expect(h.text).toContain('podman compose up -d')
  })

  it('says the server is not answering when there is no reply', () => {
    expect(describeHealth(null).state).toBe('offline')
  })
})

describe('fetchHealth', () => {
  it('reads /api/health and describes it', async () => {
    const h = await fetchHealth(fakeFetch({ status: 'ok', database: 'connected' }))
    expect(h.state).toBe('ok')
  })

  it('treats a failed request as offline instead of throwing', async () => {
    const h = await fetchHealth(() => Promise.reject(new TypeError('Failed to fetch')))
    expect(h.state).toBe('offline')
  })
})
