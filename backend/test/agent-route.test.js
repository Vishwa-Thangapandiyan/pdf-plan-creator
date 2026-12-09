import { describe, it, expect, beforeAll, afterAll, beforeEach, vi } from 'vitest'
import request from 'supertest'
import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { createApp } from '../src/app.js'
import { freshTestDatabase } from './helpers/test-db.js'

// POST /api/plans/:id/agent, on the sample plan, with a fake model in place of the real one.
describe('POST /api/plans/:id/agent', () => {
  let db, uploadDir, sent
  const placing = {
    id: 'c1',
    type: 'function',
    function: {
      name: 'place_icon',
      arguments: '{"icon_type":"tv","page":1,"room":"BEDROOM 1","x":17,"y":28}',
    },
  }
  // Asks for one icon, then says it's done.
  async function chat(req) {
    sent.push(req)
    return sent.length === 1
      ? { message: { role: 'assistant', content: null, tool_calls: [placing] } }
      : { message: { role: 'assistant', content: 'Placed a TV in Bedroom 1.' } }
  }

  const appWith = (options) => createApp({ db, uploadDir, maxUploadMb: 1, ...options })
  async function samplePlan(app) {
    return (await request(app).post('/api/plans/sample').send({ sample: 'drawn' }).expect(201)).body
  }

  beforeAll(async () => {
    db = await freshTestDatabase()
    uploadDir = await mkdtemp(path.join(tmpdir(), 'plancreator-agent-'))
  })
  afterAll(async () => {
    await db?.end()
    if (uploadDir) await rm(uploadDir, { recursive: true, force: true })
  })
  beforeEach(async () => {
    sent = []
    await db.query('DELETE FROM plans')
  })

  it('reads the page, runs the agent and returns its suggestions and the room labels', async () => {
    const app = appWith({ chat })
    const plan = await samplePlan(app)

    const res = await request(app)
      .post(`/api/plans/${plan.id}/agent`)
      .send({ page: 1, instruction: '  put a TV in bedroom 1 ' })
      .expect(200)

    expect(res.body).toMatchObject({
      suggestions: [
        { icon_type: 'tv', page_number: 1, position_x: 17, position_y: 28, room: 'BEDROOM 1' },
      ],
      question: null,
      answers: [],
      reply: 'Placed a TV in Bedroom 1.',
      stopped_at_limit: false,
      turn_limit: 5,
    })
    // The model was given page 1's labels, the trimmed instruction and a picture.
    const text = sent[0].messages[1].content[0].text
    expect(text).toContain('BEDROOM 1 at 17.2, 26.1')
    expect(text).toMatch(/Instruction: put a TV in bedroom 1$/)
    // Nothing was saved: the plan still has no icons.
    expect((await request(app).get(`/api/plans/${plan.id}`)).body.icons).toEqual([])
  })

  it('makes an icon type when none fits, saves it, and returns it with the suggestion (#29)', async () => {
    await db.query('DELETE FROM icon_types WHERE NOT builtin')
    const fn = (name, args) => ({
      id: name,
      type: 'function',
      function: { name, arguments: JSON.stringify(args) },
    })
    const replies = [
      [fn('create_icon_type', { label: 'Piano', short: 'PNO' })],
      [fn('place_icon', { icon_type: 'piano', page: 1, room: 'BEDROOM 1', x: 17, y: 28 })],
    ]
    const making = async (req) => {
      sent.push(req)
      const calls = replies[sent.length - 1]
      return calls
        ? { message: { role: 'assistant', content: null, tool_calls: calls } }
        : { message: { role: 'assistant', content: 'Placed a piano.' } }
    }
    const app = appWith({ chat: making })
    const plan = await samplePlan(app)

    const res = await request(app)
      .post(`/api/plans/${plan.id}/agent`)
      .send({ page: 1, instruction: 'a piano in bedroom 1' })
      .expect(200)
    expect(res.body.new_icon_types).toEqual([{ key: 'piano', label: 'Piano', short: 'PNO' }])
    expect(res.body.suggestions).toMatchObject([{ icon_type: 'piano', room: 'BEDROOM 1' }])
    // the type is saved for every plan; the icon is only suggested, so nothing is on the plan
    expect((await request(app).get('/api/icon-types')).body.icon_types).toHaveLength(1)
    expect((await request(app).get(`/api/plans/${plan.id}`)).body.icons).toEqual([])
    // the next run knows it, so placing it needs no making
    sent = []
    await request(app).post(`/api/plans/${plan.id}/agent`).send({ page: 1, instruction: 'x' })
    expect(sent[0].messages[0].content).toMatch(/, parking, piano\./)
  })

  it('tells the agent about the other page, and shows it that page when it asks', async () => {
    const look = {
      id: 'l1',
      type: 'function',
      function: { name: 'look_at_page', arguments: '{"page":2}' },
    }
    const upstairs = {
      id: 'c2',
      type: 'function',
      function: {
        name: 'place_icon',
        arguments: '{"icon_type":"first_aid","page":2,"room":"POOJA","x":50,"y":50}',
      },
    }
    const replies = [[look], [upstairs], null]
    const app = appWith({
      chat: async (req) => {
        sent.push(structuredClone(req))
        const calls = replies[sent.length - 1]
        return calls
          ? { message: { role: 'assistant', content: null, tool_calls: calls } }
          : { message: { role: 'assistant', content: 'Done.' } }
      },
    })
    const plan = await samplePlan(app)

    const res = await request(app)
      .post(`/api/plans/${plan.id}/agent`)
      .send({ page: 1, instruction: 'first aid in the pooja room' })
      .expect(200)

    expect(res.body.suggestions).toMatchObject([{ icon_type: 'first_aid', page_number: 2 }])
    expect(sent[0].messages[1].content[0].text).toMatch(/This plan has 2 pages.*Page 2: .*POOJA/s)
    const picture = sent[1].messages.at(-1)
    expect(picture.content[0].text).toMatch(/^Page 2, as you asked\./)
    expect(picture.content[1].image_url.url).toMatch(/^data:image\/png;base64,/)
  })

  it.each([
    [{ page: 1 }, /Type an instruction/],
    [{ page: 1, instruction: '   ' }, /Type an instruction/],
    [{ page: 1, instruction: 'x'.repeat(501) }, /500 characters or fewer \(this one has 501\)/],
    [{ instruction: 'add a sofa' }, /as a number from 1 \(this plan has 2 pages\)/],
    [{ page: 3, instruction: 'add a sofa' }, /this plan has 2 pages/],
    [{ page: '1', instruction: 'add a sofa' }, /as a number from 1/],
    [{ page: 1, instruction: 'a', follow_up: { answer: 'yes' } }, /Send the agent’s question/],
    [{ page: 1, instruction: 'a', follow_up: { question: 'Garage?' } }, /Type an answer/],
    [
      { page: 1, instruction: 'a', follow_up: { question: 'Garage?', answer: 'y'.repeat(501) } },
      /Keep the answer to 500 characters or fewer \(this one has 501\)/,
    ],
    [
      {
        page: 1,
        instruction: 'a',
        follow_up: { question: 'Garage?', answer: 'yes', placed: [{ icon_type: 'bed' }] },
      },
      /each with an icon type and a room/,
    ],
  ])('refuses %j with a sentence saying what to send', async (body, message) => {
    const app = appWith({ chat })
    const plan = await samplePlan(app)
    const res = await request(app).post(`/api/plans/${plan.id}/agent`).send(body).expect(400)
    expect(res.body.error).toMatch(message)
    expect(sent).toEqual([])
  })

  it('sends an answer to the agent’s question with the instruction, however long they are together', async () => {
    const app = appWith({ chat })
    const plan = await samplePlan(app)
    const instruction = 'i'.repeat(500)
    await request(app)
      .post(`/api/plans/${plan.id}/agent`)
      .send({
        page: 1,
        instruction,
        follow_up: {
          question: 'q'.repeat(300),
          answer: 'yes',
          placed: [{ icon_type: 'tv', room: 'KITCHEN' }],
        },
      })
      .expect(200)
    const text = sent[0].messages[1].content[0].text
    expect(text).toContain(`Instruction: ${instruction}\nYou asked the person: ${'q'.repeat(300)}`)
    expect(text).toContain('Their answer: yes')
    expect(text).toContain('tv in KITCHEN')
  })

  it('stops the model calls when the browser closes the request (Stop)', async () => {
    let signal
    const slow = (body) =>
      new Promise((resolve, reject) => {
        signal = body.signal
        body.signal.addEventListener('abort', () =>
          reject(Object.assign(new Error('x'), { name: 'AbortError' })),
        )
      })
    const app = appWith({ chat: slow })
    const plan = await samplePlan(app)
    const call = request(app)
      .post(`/api/plans/${plan.id}/agent`)
      .send({ page: 1, instruction: 'add a sofa' })
    call.catch(() => {}) // the aborted request rejects; that's the point
    await vi.waitFor(() => expect(signal).toBeDefined())
    expect(signal.aborted).toBe(false)
    call.abort()
    await vi.waitFor(() => expect(signal.aborted).toBe(true))
  })

  it('answers 404 for a plan that does not exist', async () => {
    const res = await request(appWith({ chat }))
      .post('/api/plans/999999/agent')
      .send({ page: 1, instruction: 'add a sofa' })
      .expect(404)
    expect(res.body.error).toBe('There’s no plan 999999. It may have been deleted.')
  })

  it('says the agent isn’t set up when the server has no model', async () => {
    const app = appWith({})
    const plan = await samplePlan(app)
    const res = await request(app)
      .post(`/api/plans/${plan.id}/agent`)
      .send({ page: 1, instruction: 'add a sofa' })
      .expect(503)
    expect(res.body.error).toBe('The agent isn’t set up on this server.')
  })

  it('passes on the model’s own errors, which say what to do', async () => {
    const { HttpError } = await import('../src/http-error.js')
    const failing = async () => {
      throw new HttpError(503, 'The model’s limit was reached. Wait a minute and try again.')
    }
    const app = appWith({ chat: failing })
    const plan = await samplePlan(app)
    const res = await request(app)
      .post(`/api/plans/${plan.id}/agent`)
      .send({ page: 1, instruction: 'add a sofa' })
      .expect(503)
    expect(res.body.error).toMatch(/limit was reached/)
  })
})

describe('GET /api/plans/:id/pages/:page/labels', () => {
  let db, uploadDir, app
  beforeAll(async () => {
    db = await freshTestDatabase()
    uploadDir = await mkdtemp(path.join(tmpdir(), 'plancreator-labels-'))
    app = createApp({ db, uploadDir, maxUploadMb: 1 })
  })
  afterAll(async () => {
    await db?.end()
    if (uploadDir) await rm(uploadDir, { recursive: true, force: true })
  })

  it('lists the text on the page with positions in percent', async () => {
    const plan = (
      await request(app).post('/api/plans/sample').send({ sample: 'drawn' }).expect(201)
    ).body
    const res = await request(app).get(`/api/plans/${plan.id}/pages/2/labels`).expect(200)
    expect(res.body.labels).toContainEqual(expect.objectContaining({ text: 'FIRST FLOOR PLAN' }))
    // the rooms leave out the title block
    const rooms = res.body.rooms.map((label) => label.text)
    expect(rooms).not.toContain('FIRST FLOOR PLAN')
    expect(rooms.length).toBeGreaterThan(0)
  })

  it.each(['3', '0', 'abc'])('refuses page %s with a sentence', async (page) => {
    const plan = (
      await request(app).post('/api/plans/sample').send({ sample: 'drawn' }).expect(201)
    ).body
    const res = await request(app).get(`/api/plans/${plan.id}/pages/${page}/labels`).expect(404)
    expect(res.body.error).toBe('That page isn’t in this plan. It has pages 1 to 2.')
  })

  it('answers 404 for a plan that does not exist', async () => {
    await request(app).get('/api/plans/999999/pages/1/labels').expect(404)
  })
})
