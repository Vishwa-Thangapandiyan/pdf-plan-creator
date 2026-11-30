import { describe, it, expect, beforeAll, afterAll, beforeEach } from 'vitest'
import request from 'supertest'
import { mkdtemp, readdir, readFile, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { createApp } from '../src/app.js'
import { freshTestDatabase } from './helpers/test-db.js'
import { pdfBytes } from './helpers/fixtures.js'

describe('POST /api/plans', () => {
  let db, uploadDir, app

  beforeAll(async () => {
    db = await freshTestDatabase()
    uploadDir = await mkdtemp(path.join(tmpdir(), 'plancreator-uploads-'))
    // A 1MB limit keeps the "too big" test fast; the real limit comes from MAX_UPLOAD_MB.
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

  const upload = () => request(app).post('/api/plans')
  const storedFiles = () => readdir(uploadDir)

  it('creates a plan from a PDF and a name, and keeps the PDF byte for byte', async () => {
    const pdf = pdfBytes('% ground floor\n')
    const res = await upload().field('name', '  Sai Residency  ').attach('pdf', pdf, 'sai.pdf')

    expect(res.status).toBe(201)
    expect(res.body).toMatchObject({
      name: 'Sai Residency', // trimmed
      page_count: 1,
      pdf_url: `/api/plans/${res.body.id}/pdf`,
      icons: [],
    })
    expect(res.body.id).toBeTypeOf('number')
    expect(new Date(res.body.created_at).getTime()).not.toBeNaN()
    expect(res.headers.location).toBe(`/api/plans/${res.body.id}`)
    expect(res.body).not.toHaveProperty('pdf_file_path') // where it's kept on the server stays private

    const { rows } = await db.query('SELECT * FROM plans WHERE id = $1', [res.body.id])
    expect(rows[0].name).toBe('Sai Residency')
    const files = await storedFiles()
    expect(files).toEqual([rows[0].pdf_file_path])
    expect(files[0]).toMatch(/^[0-9a-f-]{36}\.pdf$/) // a random name, not the browser's
    expect(await readFile(path.join(uploadDir, files[0]))).toEqual(pdf)
  })

  it('counts the pages of the PDF', async () => {
    const res = await upload().field('name', 'Three floors').attach('pdf', pdfBytes('', 3), 'p.pdf')
    expect(res.status).toBe(201)
    expect(res.body.page_count).toBe(3)
  })

  it('reads the name even when the form sends it after the file', async () => {
    const res = await upload().attach('pdf', pdfBytes(), 'plan.pdf').field('name', 'Name last')
    expect(res.status).toBe(201)
    expect(res.body.name).toBe('Name last')
  })

  it('gives two uploads of the same file their own plan and their own copy', async () => {
    await upload().field('name', 'Twice').attach('pdf', pdfBytes(), 'plan.pdf')
    const res = await upload().field('name', 'Twice').attach('pdf', pdfBytes(), 'plan.pdf')
    expect(res.status).toBe(201)
    expect(await storedFiles()).toHaveLength(2)
  })

  it('accepts a PDF with a little junk before %PDF-, as PDF readers do', async () => {
    const res = await upload()
      .field('name', 'Junk first')
      .attach('pdf', Buffer.concat([Buffer.from('\r\n'), pdfBytes()]), 'plan.pdf')
    expect(res.status).toBe(201)
  })

  describe('refuses, says why, and keeps nothing', () => {
    async function expectRefused(req, status, error) {
      const res = await req
      expect(res.status).toBe(status)
      expect(res.body).toEqual({ error })
      expect(await storedFiles()).toEqual([])
      const { rows } = await db.query('SELECT count(*)::int AS n FROM plans')
      expect(rows[0].n).toBe(0)
    }

    it('a file named .pdf that is not a PDF', () =>
      expectRefused(
        upload().field('name', 'x').attach('pdf', Buffer.from('PK\x03\x04 a zip file'), 'plan.pdf'),
        400,
        'This isn’t a PDF, even though its name ends in .pdf. Open it in the program that made it and export or print it as a PDF.',
      ))

    it('a file that is not a PDF and not named like one', () =>
      expectRefused(
        upload().field('name', 'x').attach('pdf', Buffer.from('\x89PNG...'), 'plan.png'),
        400,
        'This isn’t a PDF. Choose a floor plan saved as a PDF.',
      ))

    it('a file that starts like a PDF but can’t be opened', () =>
      expectRefused(
        upload().field('name', 'x').attach('pdf', Buffer.from('%PDF-1.7\nhello'), 'plan.pdf'),
        400,
        'This PDF can’t be opened: it may be damaged or protected by a password. Open it, save a fresh copy without a password, and upload that.',
      ))

    it('a form field far too long for a name', () =>
      expectRefused(
        upload().field('name', 'a'.repeat(20_000)).attach('pdf', pdfBytes(), 'plan.pdf'),
        400,
        'A form field is too long. Send the plan\'s "name" (up to 120 characters) and the "pdf".',
      ))

    it('a form with too many fields', () => {
      let req = upload()
      for (let i = 0; i < 11; i++) req = req.field(`f${i}`, 'x')
      return expectRefused(
        req.attach('pdf', pdfBytes(), 'plan.pdf'),
        400,
        'The form has too many fields. Send just "name" and "pdf".',
      )
    })

    it('an empty file', () =>
      expectRefused(
        upload().field('name', 'x').attach('pdf', Buffer.alloc(0), 'plan.pdf'),
        400,
        'This file is empty. Choose the PDF again.',
      ))

    it('a file over the limit, naming its size', () =>
      expectRefused(
        upload()
          .field('name', 'x')
          .attach('pdf', pdfBytes('x'.repeat(1.5 * 1024 * 1024)), 'big.pdf'),
        413,
        'This file is 1.5MB — the limit is 1MB. Saving the PDF again at a lower image quality usually brings it under.',
      ))

    it('a form with no file', () =>
      expectRefused(upload().field('name', 'x'), 400, 'Choose a PDF to upload.'))

    it('a JSON body instead of a form', () =>
      expectRefused(upload().send({ name: 'x' }), 400, 'Choose a PDF to upload.'))

    it('a missing name', () =>
      expectRefused(upload().attach('pdf', pdfBytes(), 'plan.pdf'), 400, 'Give the plan a name.'))

    it('a blank name', () =>
      expectRefused(
        upload().field('name', '   ').attach('pdf', pdfBytes(), 'plan.pdf'),
        400,
        'Give the plan a name.',
      ))

    it('a name over 120 characters', () =>
      expectRefused(
        upload().field('name', 'a'.repeat(134)).attach('pdf', pdfBytes(), 'plan.pdf'),
        400,
        'Keep the name to 120 characters or fewer (this one has 134).',
      ))

    it('two files', () =>
      expectRefused(
        upload()
          .field('name', 'x')
          .attach('pdf', pdfBytes(), 'a.pdf')
          .attach('pdf', pdfBytes(), 'b.pdf'),
        400,
        'Send one PDF, in the form field "pdf".',
      ))

    it('a file in the wrong form field', () =>
      expectRefused(
        upload().field('name', 'x').attach('file', pdfBytes(), 'plan.pdf'),
        400,
        'Send one PDF, in the form field "pdf".',
      ))

    it('a form that is cut off halfway', () =>
      expectRefused(
        upload()
          .set('Content-Type', 'multipart/form-data; boundary=XYZ')
          .send(
            '--XYZ\r\nContent-Disposition: form-data; name="pdf"; filename="a.pdf"\r\n\r\n%PDF-1.7',
          ),
        400,
        'The upload was cut off or couldn’t be read. Try again.',
      ))
  })

  it('removes the saved file again if the database refuses the plan', async () => {
    const failingDb = { query: () => Promise.reject(new Error('connection lost')) }
    const failingApp = createApp({ db: failingDb, uploadDir, maxUploadMb: 1 })
    const quiet = console.error
    console.error = () => {} // the error handler logs the failure; keep the test output clean
    try {
      const res = await request(failingApp)
        .post('/api/plans')
        .field('name', 'x')
        .attach('pdf', pdfBytes(), 'plan.pdf')
      expect(res.status).toBe(500)
    } finally {
      console.error = quiet
    }
    expect(await storedFiles()).toEqual([])
  })
})
