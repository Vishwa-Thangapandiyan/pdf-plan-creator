import { describe, it, expect, beforeAll, afterAll, beforeEach } from 'vitest'
import request from 'supertest'
import { mkdtemp, readdir, rm, writeFile, readFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { createApp } from '../src/app.js'
import { readLabels } from '../src/pages/read-page.js'
import { freshTestDatabase } from './helpers/test-db.js'

// GET /api/plans/:id/export (#24): the PDF with the saved icons drawn on, as a download.
describe('GET /api/plans/:id/export', () => {
  let db, uploadDir, app

  beforeAll(async () => {
    db = await freshTestDatabase()
    uploadDir = await mkdtemp(path.join(tmpdir(), 'plancreator-export-'))
    app = createApp({ db, uploadDir, maxUploadMb: 1 })
  })
  afterAll(async () => {
    await db?.end()
    if (uploadDir) await rm(uploadDir, { recursive: true, force: true })
  })
  beforeEach(async () => {
    await db.query('DELETE FROM plans')
    await db.query('DELETE FROM icon_types WHERE NOT builtin')
    for (const f of await readdir(uploadDir)) await rm(path.join(uploadDir, f))
  })

  // the drawn sample (2 pages, with room labels), saved with these icons
  async function planWith(icons, name = '2BHK Residence') {
    const plan = (await request(app).post('/api/plans/sample').send({ sample: 'drawn' })).body
    await request(app).put(`/api/plans/${plan.id}`).send({ name, icons }).expect(200)
    return plan
  }
  // the export as bytes (Supertest only buffers types it knows, so ask it to)
  const download = (id) =>
    request(app)
      .get(`/api/plans/${id}/export`)
      .buffer(true)
      .parse((res, done) => {
        const chunks = []
        res.on('data', (chunk) => chunks.push(chunk))
        res.on('end', () => done(null, Buffer.concat(chunks)))
      })

  it('sends a copy of the PDF with the saved icons, as a download named after the plan', async () => {
    await request(app).post('/api/icon-types').send({ label: 'Piano', short: 'PNO' }).expect(201)
    const plan = await planWith([
      { page_number: 1, icon_type: 'piano', position_x: 40, position_y: 62 },
      { page_number: 2, icon_type: 'first_aid', position_x: 30, position_y: 30 },
    ])
    const stored = (await readdir(uploadDir)).find((f) => f.endsWith('.pdf'))
    const before = await readFile(path.join(uploadDir, stored))

    const res = await download(plan.id).expect(200)
    expect(res.headers['content-type']).toBe('application/pdf')
    expect(res.headers['content-disposition']).toBe(
      'attachment; filename="2BHK Residence with icons.pdf"',
    )
    expect(res.body.subarray(0, 5).toString()).toBe('%PDF-')
    // the piano's letters are on page 1, where it was saved; the room labels are still there
    const labels = await readLabels(res.body, 1)
    const pno = labels.find((l) => l.text === 'PNO')
    expect(pno.x).toBeCloseTo(40, 0)
    expect(labels.map((l) => l.text)).toContain('KITCHEN')
    // the stored PDF is unchanged
    expect((await readFile(path.join(uploadDir, stored))).equals(before)).toBe(true)
  })

  it('makes a file name a computer accepts, whatever the plan is called', async () => {
    const plan = await planWith([], 'Ground / first: “final”?')
    const res = await download(plan.id).expect(200)
    expect(res.headers['content-disposition']).toContain(
      `filename*=UTF-8''Ground%20-%20first-%20%E2%80%9Cfinal%E2%80%9D-%20with%20icons.pdf`,
    )
  })

  it('says so when the plan or its PDF is missing, or the PDF can’t be copied', async () => {
    expect((await request(app).get('/api/plans/99999/export').expect(404)).body.error).toBe(
      'There’s no plan 99999. It may have been deleted.',
    )
    const plan = await planWith([])
    const stored = (await readdir(uploadDir)).find((f) => f.endsWith('.pdf'))
    await writeFile(path.join(uploadDir, stored), 'not a pdf any more')
    expect((await request(app).get(`/api/plans/${plan.id}/export`).expect(422)).body.error).toBe(
      'This plan’s PDF couldn’t be copied with its icons. The plan itself is fine and still opens in the editor.',
    )
    await rm(path.join(uploadDir, stored))
    expect((await request(app).get(`/api/plans/${plan.id}/export`).expect(404)).body.error).toBe(
      `The PDF for plan ${plan.id} is missing from the server. Upload it again as a new plan.`,
    )
  })
})
