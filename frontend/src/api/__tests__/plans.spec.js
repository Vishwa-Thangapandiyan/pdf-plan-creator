import { describe, it, expect, vi } from 'vitest'
import {
  askAgent,
  createSamplePlan,
  fetchLabels,
  deletePlan,
  fetchPlan,
  listPlans,
  renamePlan,
  savePlan,
  uploadPlan,
} from '../plans'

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

  it('leaves out suggested icons nobody accepted', async () => {
    const fetchMock = reply(200, { id: 7 })
    const icon = { key: 'new-1', page_number: 1, icon_type: 'tv', position_x: 5, position_y: 6 }
    await savePlan(
      7,
      { name: 'Sai', icons: [icon, { ...icon, key: 'new-2', suggested: true }] },
      fetchMock,
    )
    expect(JSON.parse(fetchMock.mock.calls[0][1].body).icons).toHaveLength(1)
  })

  it('renames with PATCH, sending only the name', async () => {
    const fetchMock = reply(200, { id: 7, name: 'New name' })
    await renamePlan(7, 'New name', fetchMock)
    const [url, options] = fetchMock.mock.calls[0]
    expect([url, options.method, JSON.parse(options.body)]).toEqual([
      '/api/plans/7',
      'PATCH',
      { name: 'New name' },
    ])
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

describe('uploadPlan', () => {
  // a stand-in XMLHttpRequest the test drives by hand
  class FakeXhr {
    static last = null
    upload = {}
    constructor() {
      FakeXhr.last = this
    }
    open(method, url) {
      Object.assign(this, { method, url })
    }
    send(form) {
      this.form = form
    }
    abort() {
      this.onabort()
    }
    answer(status, response) {
      Object.assign(this, { status, response })
      this.onload()
    }
  }
  const file = new File(['%PDF-1.7'], 'plan.pdf')

  it('posts the name and the PDF as a form, reports progress, and returns the new plan', async () => {
    const progress = []
    const { promise } = uploadPlan(
      { name: 'Sai', file, onProgress: (sent, total) => progress.push([sent, total]) },
      FakeXhr,
    )
    const xhr = FakeXhr.last
    expect([xhr.method, xhr.url]).toEqual(['POST', '/api/plans'])
    expect(xhr.form.get('name')).toBe('Sai')
    expect(xhr.form.get('pdf').name).toBe('plan.pdf')
    xhr.upload.onprogress({ loaded: 5, total: 10 })
    xhr.answer(201, { id: 11 })
    await expect(promise).resolves.toEqual({ id: 11 })
    expect(progress).toEqual([[5, 10]])
  })

  it('rejects with the API’s sentence and status', async () => {
    const { promise } = uploadPlan({ name: 'Sai', file }, FakeXhr)
    FakeXhr.last.answer(413, { error: 'This file is 23.8MB — the limit is 20MB.' })
    await expect(promise).rejects.toMatchObject({
      message: 'This file is 23.8MB — the limit is 20MB.',
      status: 413,
    })
  })

  it('can be cancelled, and says it was', async () => {
    const { promise, cancel } = uploadPlan({ name: 'Sai', file }, FakeXhr)
    cancel()
    await expect(promise).rejects.toMatchObject({ cancelled: true })
  })

  it('says the server isn’t answering when the upload can’t be sent', async () => {
    const { promise } = uploadPlan({ name: 'Sai', file }, FakeXhr)
    FakeXhr.last.onerror()
    await expect(promise).rejects.toMatchObject({ status: 0 })
  })
})

describe('the agent', () => {
  it('reads a page’s labels', async () => {
    const kitchen = { text: 'KITCHEN', x: 63.7, y: 58.1 }
    const scale = { text: 'SCALE', x: 90, y: 90 }
    const fetchMock = reply(200, { labels: [kitchen, scale], rooms: [kitchen] })
    await expect(fetchLabels(7, 2, fetchMock)).resolves.toEqual({
      labels: [kitchen, scale],
      rooms: [kitchen],
    })
    expect(fetchMock).toHaveBeenCalledWith('/api/plans/7/pages/2/labels')
  })

  it('sends the page and instruction, and returns the agent’s answer', async () => {
    const fetchMock = reply(200, { suggestions: [], question: 'Which room?', reply: null })
    const answer = await askAgent(7, { page: 1, instruction: 'add a sofa' }, {}, fetchMock)
    expect(answer.question).toBe('Which room?')
    const [url, options] = fetchMock.mock.calls[0]
    expect([url, options.method, JSON.parse(options.body)]).toEqual([
      '/api/plans/7/agent',
      'POST',
      { page: 1, instruction: 'add a sofa' },
    ])
  })

  it('sends an answer to the agent’s question as a follow-up', async () => {
    const fetchMock = reply(200, { suggestions: [], question: null, reply: 'Done.' })
    const followUp = { question: 'Garage?', answer: 'yes', placed: [] }
    await askAgent(7, { page: 1, instruction: 'add parking', followUp }, {}, fetchMock)
    expect(JSON.parse(fetchMock.mock.calls[0][1].body)).toEqual({
      page: 1,
      instruction: 'add parking',
      follow_up: followUp,
    })
  })

  it('passes on the API’s sentence, and says when it was stopped', async () => {
    const busy = reply(503, { error: 'The model is busy. Try again.' })
    await expect(askAgent(7, { page: 1, instruction: 'x' }, {}, busy)).rejects.toMatchObject({
      message: 'The model is busy. Try again.',
      status: 503,
    })
    const controller = new AbortController()
    const hanging = vi.fn(
      (url, { signal }) =>
        new Promise((resolve, reject) =>
          signal.addEventListener('abort', () => reject(new Error('aborted'))),
        ),
    )
    const asked = askAgent(7, { page: 1, instruction: 'x' }, { signal: controller.signal }, hanging)
    controller.abort()
    await expect(asked).rejects.toMatchObject({ cancelled: true, message: 'Stopped.' })
  })
})
