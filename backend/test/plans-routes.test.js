import { describe, it, expect, beforeAll, afterAll, beforeEach } from 'vitest'
import request from 'supertest'
import { mkdtemp, readdir, readFile, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { createApp } from '../src/app.js'
import { createPlanStore } from '../src/plan-store.js'
import { freshTestDatabase } from './helpers/test-db.js'
import { pdfBytes } from './helpers/fixtures.js'

const sofa = { page_number: 1, icon_type: 'sofa', position_x: 35.1234, position_y: 45 }
const stove = { page_number: 2, icon_type: 'kitchen_stove', position_x: 70, position_y: 20.5 }
const extinguisher = {
  page_number: 2,
  icon_type: 'fire_extinguisher',
  position_x: 0,
  position_y: 100,
}

describe('the plans routes', () => {
  let db, uploadDir, app

  beforeAll(async () => {
    db = await freshTestDatabase()
    uploadDir = await mkdtemp(path.join(tmpdir(), 'plancreator-uploads-'))
    app = createApp({ db, uploadDir, maxUploadMb: 1 })
  })
  afterAll(async () => {
    await db?.end()
    if (uploadDir) await rm(uploadDir, { recursive: true, force: true })
  })
  beforeEach(async () => {
    await db.query('DELETE FROM plans')
    for (const f of await readdir(uploadDir)) await rm(path.join(uploadDir, f))
  })

  async function createPlan(name = 'Sai Residency', pdf = pdfBytes('', 2)) {
    const res = await request(app)
      .post('/api/plans')
      .field('name', name)
      .attach('pdf', pdf, 'p.pdf')
    expect(res.status).toBe(201)
    return res.body
  }
  const save = (id, body) => request(app).put(`/api/plans/${id}`).send(body)

  describe('GET /api/plans', () => {
    it('is an empty list before any plan exists', async () => {
      const res = await request(app).get('/api/plans')
      expect(res.status).toBe(200)
      expect(res.body).toEqual([])
    })

    it('lists plans, the most recently saved first, with their icon counts', async () => {
      const older = await createPlan('Older')
      const newer = await createPlan('Newer')
      await save(older.id, { name: 'Older', icons: [sofa, stove, extinguisher, extinguisher] })

      const res = await request(app).get('/api/plans')
      expect(res.body.map((p) => p.name)).toEqual(['Older', 'Newer']) // Older was saved last
      expect(res.body[0]).toMatchObject({
        id: older.id,
        pdf_url: `/api/plans/${older.id}/pdf`,
        icon_count: 4,
        icon_counts: {
          kitchen_stove: 1,
          parking: 0,
          sofa: 1,
          tv: 0,
          fire_extinguisher: 2,
          first_aid: 0,
        },
      })
      expect(res.body[1]).toMatchObject({ id: newer.id, icon_count: 0 })
      expect(res.body[0]).not.toHaveProperty('icons') // the list carries counts, not every icon
    })
  })

  describe('GET /api/plans/:id', () => {
    it('returns the plan with its icons, in page order, positions exactly as saved', async () => {
      const plan = await createPlan()
      await save(plan.id, { name: plan.name, icons: [stove, sofa] })

      const res = await request(app).get(`/api/plans/${plan.id}`)
      expect(res.status).toBe(200)
      expect(res.body).toMatchObject({ id: plan.id, name: 'Sai Residency' })
      expect(res.body.icons.map(({ id, ...rest }) => rest)).toEqual([sofa, stove])
      expect(res.body.icons[0].id).toBeTypeOf('number')
    })

    it.each(['999999', 'abc', '0', '1.5', '99999999999'])('answers 404 for plan %s', async (id) => {
      const res = await request(app).get(`/api/plans/${id}`)
      expect(res.status).toBe(404)
      expect(res.body).toEqual({ error: `There’s no plan ${id}. It may have been deleted.` })
    })
  })

  describe('GET /api/plans/:id/pdf', () => {
    it('sends the original PDF, byte for byte', async () => {
      const pdf = pdfBytes('the original', 2)
      const plan = await createPlan('With PDF', pdf)
      const res = await request(app)
        .get(plan.pdf_url)
        .buffer(true)
        .parse((r, cb) => {
          const chunks = []
          r.on('data', (c) => chunks.push(c))
          r.on('end', () => cb(null, Buffer.concat(chunks)))
        })
      expect(res.status).toBe(200)
      expect(res.headers['content-type']).toBe('application/pdf')
      expect(res.body).toEqual(pdf)
    })

    it('answers 404 with a plain sentence when the file has gone missing', async () => {
      const plan = await createPlan()
      for (const f of await readdir(uploadDir)) await rm(path.join(uploadDir, f))
      const res = await request(app).get(plan.pdf_url)
      expect(res.status).toBe(404)
      expect(res.body).toEqual({
        error: `The PDF for plan ${plan.id} is missing from the server. Upload it again as a new plan.`,
      })
    })

    it('answers 404 for a plan that does not exist', async () => {
      const res = await request(app).get('/api/plans/424242/pdf')
      expect(res.status).toBe(404)
    })
  })

  describe('PUT /api/plans/:id', () => {
    it('saves the name and the icons, and returns the saved plan', async () => {
      const plan = await createPlan()
      const res = await save(plan.id, { name: '  Sai Residency, revised ', icons: [sofa, stove] })
      expect(res.status).toBe(200)
      expect(res.body.name).toBe('Sai Residency, revised')
      expect(res.body.icons).toHaveLength(2)
      expect(new Date(res.body.updated_at) >= new Date(plan.updated_at)).toBe(true)
    })

    it('saving the same plan twice never duplicates its icons', async () => {
      const plan = await createPlan()
      await save(plan.id, { name: plan.name, icons: [sofa, stove] })
      await save(plan.id, { name: plan.name, icons: [sofa, stove] })
      const res = await request(app).get(`/api/plans/${plan.id}`)
      expect(res.body.icons).toHaveLength(2)
      const { rows } = await db.query('SELECT count(*)::int AS n FROM plans')
      expect(rows[0].n).toBe(1) // and never makes a second plan
    })

    it('replaces the icons: moved, removed and added icons all come back as saved', async () => {
      const plan = await createPlan()
      await save(plan.id, { name: plan.name, icons: [sofa, stove] })
      const moved = { ...sofa, position_x: 80 }
      await save(plan.id, { name: plan.name, icons: [moved, extinguisher] })
      const res = await request(app).get(`/api/plans/${plan.id}`)
      expect(res.body.icons.map(({ id, ...rest }) => rest)).toEqual([moved, extinguisher])
    })

    it('keeps several icons on the same page', async () => {
      const plan = await createPlan()
      const second = { ...sofa, position_x: 60, position_y: 30 }
      await save(plan.id, { name: plan.name, icons: [sofa, second, { ...sofa, icon_type: 'tv' }] })
      const res = await request(app).get(`/api/plans/${plan.id}`)
      expect(res.body.icons.filter((i) => i.page_number === 1)).toHaveLength(3)
    })

    it('accepts any page for a plan made before pages were counted', async () => {
      const plan = await createPlan()
      await db.query('UPDATE plans SET page_count = NULL WHERE id = $1', [plan.id])
      const res = await save(plan.id, { name: plan.name, icons: [{ ...sofa, page_number: 9 }] })
      expect(res.status).toBe(200)
      expect(res.body.page_count).toBeNull()
    })

    it('saves an empty list, removing every icon', async () => {
      const plan = await createPlan()
      await save(plan.id, { name: plan.name, icons: [sofa] })
      const res = await save(plan.id, { name: plan.name, icons: [] })
      expect(res.status).toBe(200)
      expect(res.body.icons).toEqual([])
    })

    it("doesn't touch another plan's icons", async () => {
      const a = await createPlan('A')
      const b = await createPlan('B')
      await save(a.id, { name: 'A', icons: [sofa] })
      await save(b.id, { name: 'B', icons: [stove] })
      const res = await request(app).get(`/api/plans/${a.id}`)
      expect(res.body.icons.map((i) => i.icon_type)).toEqual(['sofa'])
    })

    it('answers 404 for a plan that does not exist', async () => {
      const res = await save(424242, { name: 'x', icons: [] })
      expect(res.status).toBe(404)
      expect(res.body).toEqual({ error: 'There’s no plan 424242. It may have been deleted.' })
    })

    describe('refuses a bad save, says why, and changes nothing', () => {
      const cases = [
        ['no body', undefined, 'Send the plan as JSON: {"name": "...", "icons": [...]}.'],
        ['a list as the body', [sofa], 'Send the plan as JSON: {"name": "...", "icons": [...]}.'],
        ['a blank name', { name: ' ', icons: [] }, 'Give the plan a name.'],
        [
          'no icons list',
          { name: 'x' },
          'Send the icons as a list, even if it is empty: "icons": [].',
        ],
        ['an icon that is not an object', { name: 'x', icons: [sofa, 7] }, "Icon 2 isn't an icon."],
        [
          'an unknown icon type',
          { name: 'x', icons: [{ ...sofa, icon_type: 'lamp' }] },
          'Icon 1 has an unknown icon type ("lamp"). Use one of: kitchen_stove, parking, sofa, tv, fire_extinguisher, first_aid.',
        ],
        [
          'page 0',
          { name: 'x', icons: [sofa, { ...stove, page_number: 0 }] },
          'Icon 2 needs a page_number that is a whole number from 1 (it is 0).',
        ],
        [
          'a page number sent as text',
          { name: 'x', icons: [{ ...sofa, page_number: '1' }] },
          'Icon 1 needs a page_number that is a whole number from 1 (it is "1").',
        ],
        [
          'a page the plan does not have',
          { name: 'x', icons: [sofa, { ...stove, page_number: 3 }] },
          'Icon 2 is on page 3, but this plan has 2 pages.',
        ],
        [
          'a page number too big to store',
          { name: 'x', icons: [{ ...sofa, page_number: 3_000_000_000 }] },
          'Icon 1 needs a page_number that is a whole number from 1 (it is 3000000000).',
        ],
        [
          'a missing page number',
          { name: 'x', icons: [{ ...sofa, page_number: undefined }] },
          'Icon 1 needs a page_number, counting pages from 1.',
        ],
        [
          'a missing icon type',
          { name: 'x', icons: [{ ...sofa, icon_type: undefined }] },
          'Icon 1 needs an icon_type: one of kitchen_stove, parking, sofa, tv, fire_extinguisher, first_aid.',
        ],
        [
          'x off the page',
          { name: 'x', icons: [{ ...sofa, position_x: 140 }] },
          'Icon 1 is off the page: position_x must be from 0 to 100 (it is 140).',
        ],
        [
          'y below 0',
          { name: 'x', icons: [{ ...sofa, position_y: -1 }] },
          'Icon 1 is off the page: position_y must be from 0 to 100 (it is -1).',
        ],
        [
          'a missing position',
          { name: 'x', icons: [{ ...sofa, position_y: undefined }] },
          'Icon 1 needs a position_y: a number from 0 to 100.',
        ],
        [
          'a position sent as text',
          { name: 'x', icons: [{ ...sofa, position_x: '40' }] },
          'Icon 1 needs a position_x that is a number from 0 to 100 (it is "40").',
        ],
        [
          'too many icons',
          { name: 'x', icons: Array(2001).fill(sofa) },
          'A plan can hold up to 2,000 icons (this one has 2,001).',
        ],
      ]

      it.each(cases)('%s', async (_label, body, error) => {
        const plan = await createPlan('Before')
        await save(plan.id, { name: 'Before', icons: [sofa] })
        const req = request(app).put(`/api/plans/${plan.id}`)
        const res = await (body === undefined ? req : req.send(body))
        expect(res.status).toBe(400)
        expect(res.body).toEqual({ error })
        const after = await request(app).get(`/api/plans/${plan.id}`)
        expect(after.body.name).toBe('Before')
        expect(after.body.icons).toHaveLength(1)
      })
    })

    it('is all or nothing: when one icon fails in the database, the old icons stay', async () => {
      // Skip the route's checks and hand the store an icon only the database refuses,
      // to prove the transaction undoes the DELETE that ran before it.
      const plan = await createPlan()
      await save(plan.id, { name: plan.name, icons: [sofa, stove] })
      const store = createPlanStore(db)
      await expect(
        store.save(plan.id, { name: 'Changed', icons: [sofa, { ...stove, position_x: 500 }] }),
      ).rejects.toThrow(/plan_icons_position_x_check/)

      const res = await request(app).get(`/api/plans/${plan.id}`)
      expect(res.body.name).toBe('Sai Residency')
      expect(res.body.icons).toHaveLength(2)
    })
  })

  describe('POST /api/plans/sample', () => {
    const samplePdf = (file) => readFile(new URL(`../../samples/${file}`, import.meta.url))

    it('creates a new plan with its own copy of the online sample (a plan from Wikimedia Commons)', async () => {
      const res = await request(app).post('/api/plans/sample')
      expect(res.status).toBe(201)
      expect(res.body).toMatchObject({ name: '2BHK bungalow (sample)', page_count: 1, icons: [] })
      expect(res.headers.location).toBe(`/api/plans/${res.body.id}`)

      const files = await readdir(uploadDir)
      expect(files).toHaveLength(1)
      const copy = await readFile(path.join(uploadDir, files[0]))
      expect(copy).toEqual(await samplePdf('commons-2bhk.pdf'))
      expect(copy.subarray(0, 5).toString()).toBe('%PDF-')
    })

    it('creates the 2-page drawn sample when asked for it', async () => {
      const res = await request(app).post('/api/plans/sample').send({ sample: 'drawn' }).expect(201)
      expect(res.body).toMatchObject({ name: '2BHK Residence (sample)', page_count: 2 })
      const files = await readdir(uploadDir)
      expect(await readFile(path.join(uploadDir, files[0]))).toEqual(
        await samplePdf('2bhk-sample.pdf'),
      )
    })

    it.each([['garage'], [7], ['toString']])(
      'refuses a sample that doesn’t exist: %j',
      async (sample) => {
        const res = await request(app).post('/api/plans/sample').send({ sample }).expect(400)
        expect(res.body.error).toBe(
          `There’s no sample called ${JSON.stringify(sample)}. Use "online" or "drawn".`,
        )
        expect(await readdir(uploadDir)).toEqual([])
      },
    )

    it('makes a separate plan each time, and deleting one leaves the sample intact', async () => {
      const first = (await request(app).post('/api/plans/sample')).body
      const second = (await request(app).post('/api/plans/sample')).body
      expect(second.id).not.toBe(first.id)
      await request(app).delete(`/api/plans/${first.id}`)
      expect((await request(app).get(second.pdf_url)).status).toBe(200)
      expect((await samplePdf('commons-2bhk.pdf')).length).toBeGreaterThan(0)
    })
  })

  describe('PATCH /api/plans/:id (rename)', () => {
    const rename = (id, body) => request(app).patch(`/api/plans/${id}`).send(body)

    it('renames the plan and leaves its icons as they are', async () => {
      const plan = await createPlan()
      await save(plan.id, { name: 'Old', icons: [sofa, stove] })
      const res = await rename(plan.id, { name: '  New name ' })
      expect(res.status).toBe(200)
      expect(res.body.name).toBe('New name')
      expect(res.body.icons).toHaveLength(2)
    })

    it('refuses a blank name, and a plan that isn’t there', async () => {
      const plan = await createPlan()
      expect((await rename(plan.id, { name: '  ' })).body).toEqual({
        error: 'Give the plan a name.',
      })
      const res = await rename(424242, { name: 'x' })
      expect(res.status).toBe(404)
    })
  })

  describe('DELETE /api/plans/:id', () => {
    it('removes the plan, its icons and its PDF', async () => {
      const keep = await createPlan('Keep')
      const plan = await createPlan('Delete me')
      await save(plan.id, { name: plan.name, icons: [sofa, stove] })
      expect(await readdir(uploadDir)).toHaveLength(2)

      const res = await request(app).delete(`/api/plans/${plan.id}`)
      expect(res.status).toBe(204)
      expect((await request(app).get(`/api/plans/${plan.id}`)).status).toBe(404)
      const { rows } = await db.query('SELECT count(*)::int AS n FROM plan_icons')
      expect(rows[0].n).toBe(0)
      expect(await readdir(uploadDir)).toHaveLength(1) // only Keep's PDF is left
      expect((await request(app).get(`/api/plans/${keep.id}`)).status).toBe(200)
    })

    it('still deletes the plan when its PDF is already gone', async () => {
      const plan = await createPlan()
      for (const f of await readdir(uploadDir)) await rm(path.join(uploadDir, f))
      const res = await request(app).delete(`/api/plans/${plan.id}`)
      expect(res.status).toBe(204)
    })

    it('answers 404 the second time', async () => {
      const plan = await createPlan()
      await request(app).delete(`/api/plans/${plan.id}`)
      const res = await request(app).delete(`/api/plans/${plan.id}`)
      expect(res.status).toBe(404)
      expect(res.body).toEqual({ error: `There’s no plan ${plan.id}. It may have been deleted.` })
    })
  })
})
