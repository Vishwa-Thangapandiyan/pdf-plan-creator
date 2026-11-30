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
    const health = describeHealth({ status: 'degraded', database: 'unreachable' })
    expect(health.state).toBe('degraded')
    expect(health.text).toContain('podman compose up -d')
    expect(health.text).not.toContain('`')
  })

  it('says the server is not answering when there is no reply', () => {
    expect(describeHealth(null).state).toBe('offline')
  })
})

describe('fetchHealth', () => {
  it('reads /api/health and describes it', async () => {
    const health = await fetchHealth(fakeFetch({ status: 'ok', database: 'connected' }))
    expect(health.state).toBe('ok')
  })

  it('treats a failed request as offline instead of throwing', async () => {
    const health = await fetchHealth(() => Promise.reject(new TypeError('Failed to fetch')))
    expect(health.state).toBe('offline')
  })
})
