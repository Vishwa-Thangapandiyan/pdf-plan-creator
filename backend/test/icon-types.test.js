import { describe, it, expect, beforeAll, afterAll, beforeEach } from 'vitest'
import request from 'supertest'
import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { createApp } from '../src/app.js'
import { ICON_TYPES } from '../src/icon-types.js'
import { OWN_TYPES_MAX, cleanLabel, keyFor, shortFor } from '../src/icon-type-store.js'
import { freshTestDatabase } from './helpers/test-db.js'

// Icon types of your own (#29): made by the agent or from the find box, saved in icon_types.

describe('naming an icon type', () => {
  it('tidies the name: spaces, and a capital first letter unless it has its own', () => {
    expect(cleanLabel('  water   tank ')).toBe('Water tank')
    expect(cleanLabel('iPad stand')).toBe('iPad stand')
    expect(cleanLabel('पियानो')).toBe('पियानो') // any language
  })

  it.each([[''], ['   '], [42], ['x'.repeat(41)], ['<script>'], ['123'], [null]])(
    'refuses %j, saying what a name looks like',
    (raw) => {
      expect(() => cleanLabel(raw)).toThrow('Name the icon type in 1 to 40 letters')
    },
  )

  it('makes a key from the name, or a fingerprint when it has no Latin letters', () => {
    expect(keyFor('Water tank')).toBe('water_tank')
    expect(keyFor('Café table')).toBe('cafe_table')
    expect(keyFor('3D printer')).toMatch(/^own_[0-9a-f]{8}$/) // a key must start with a letter
    expect(keyFor('पियानो')).toMatch(/^own_[0-9a-f]{8}$/)
    expect(keyFor('पियानो')).toBe(keyFor('पियानो')) // the same name, the same key
  })

  it('picks the letters drawn on the square', () => {
    expect(shortFor('Piano', 'pno')).toBe('PNO') // asked for
    expect(shortFor('Piano', 'PIANO')).toBe('PIA') // at most 3
    expect(shortFor('Water tank')).toBe('WT') // first letters of the words
    expect(shortFor('Piano')).toBe('PIA') // the first three of one word
    expect(shortFor('पियानो')).toBe('NEW') // no Latin letters to use
  })
})

describe('the icon types routes', () => {
  let db, uploadDir, app

  beforeAll(async () => {
    db = await freshTestDatabase()
    uploadDir = await mkdtemp(path.join(tmpdir(), 'plancreator-types-'))
    app = createApp({ db, uploadDir, maxUploadMb: 1 })
  })
  afterAll(async () => {
    await db?.end()
    if (uploadDir) await rm(uploadDir, { recursive: true, force: true })
  })
  beforeEach(async () => {
    await db.query('DELETE FROM plans')
    await db.query('DELETE FROM icon_types WHERE NOT builtin')
  })

  const make = (body) => request(app).post('/api/icon-types').send(body)

  it('the table holds the 22 built-in types, the same as the code', async () => {
    const { rows } = await db.query('SELECT key FROM icon_types WHERE builtin ORDER BY key')
    expect(rows.map((r) => r.key)).toEqual([...ICON_TYPES].sort())
    expect((await request(app).get('/api/icon-types').expect(200)).body).toEqual({
      icon_types: [], // none of your own yet
    })
  })

  it('makes an icon type, then lists it', async () => {
    const res = await make({ label: 'piano', short: 'pno' }).expect(201)
    expect(res.body).toEqual({
      icon_type: { key: 'piano', label: 'Piano', short: 'PNO', builtin: false },
      made: true,
    })
    await make({ label: 'Water tank' }).expect(201)
    expect((await request(app).get('/api/icon-types')).body.icon_types).toEqual([
      { key: 'piano', label: 'Piano', short: 'PNO' },
      { key: 'water_tank', label: 'Water tank', short: 'WT' },
    ])
  })

  it('a name that’s taken gives back the type that has it, built-in ones too', async () => {
    await make({ label: 'Piano' }).expect(201)
    const again = await make({ label: '  PIANO ' }).expect(200)
    expect(again.body).toMatchObject({ icon_type: { key: 'piano' }, made: false })
    const sofa = await make({ label: 'sofa' }).expect(200)
    expect(sofa.body).toEqual({
      icon_type: { key: 'sofa', label: 'Sofa', short: null, builtin: true },
      made: false,
    })
    expect((await request(app).get('/api/icon-types')).body.icon_types).toHaveLength(1)
  })

  it('refuses a bad name, saying what to do', async () => {
    const res = await make({ label: '' }).expect(400)
    expect(res.body.error).toBe(
      'Name the icon type in 1 to 40 letters, like “Piano” or “Water tank”.',
    )
  })

  it(`stops at ${OWN_TYPES_MAX} of your own`, async () => {
    await db.query(
      `INSERT INTO icon_types (key, label, short)
       SELECT 'own_t' || n, 'Thing ' || n, 'T' FROM generate_series(1, $1) AS n`,
      [OWN_TYPES_MAX],
    )
    const res = await make({ label: 'Piano' }).expect(409)
    expect(res.body.error).toMatch(/^There are 100 icon types of your own, the most there can be/)
  })

  it('a plan can be saved with your own icon type, and it stays while a plan uses it', async () => {
    await make({ label: 'Piano' }).expect(201)
    const plan = (await request(app).post('/api/plans/sample').send({ sample: 'drawn' })).body
    const icon = { page_number: 1, icon_type: 'piano', position_x: 40, position_y: 50 }
    await request(app)
      .put(`/api/plans/${plan.id}`)
      .send({ name: plan.name, icons: [icon] })
      .expect(200)
    expect((await request(app).get(`/api/plans/${plan.id}`)).body.icons[0].icon_type).toBe('piano')

    const res = await request(app).delete('/api/icon-types/piano').expect(409)
    expect(res.body.error).toBe(
      'Piano is on a plan, so it stays. Delete those icons and save, then remove it.',
    )
    // once the plan no longer uses it, it can go
    await request(app).put(`/api/plans/${plan.id}`).send({ name: plan.name, icons: [] }).expect(200)
    await request(app).delete('/api/icon-types/piano').expect(204)
    expect((await request(app).get('/api/icon-types')).body.icon_types).toEqual([])
  })

  it('a save with an icon type nobody made is refused, naming the ones there are', async () => {
    await make({ label: 'Piano' }).expect(201)
    const plan = (await request(app).post('/api/plans/sample').send({ sample: 'drawn' })).body
    const icon = { page_number: 1, icon_type: 'harp', position_x: 40, position_y: 50 }
    const res = await request(app)
      .put(`/api/plans/${plan.id}`)
      .send({ name: plan.name, icons: [icon] })
      .expect(400)
    expect(res.body.error).toMatch(/^Icon 1 has an unknown icon type \("harp"\)\. Use one of: /)
    expect(res.body.error).toMatch(/, parking, piano\.$/) // the 22, then your own
  })

  it('built-in types and unknown keys can’t be removed', async () => {
    expect((await request(app).delete('/api/icon-types/sofa').expect(400)).body.error).toBe(
      'Sofa is one of the 22 icon types that come with the app, so it can’t be removed.',
    )
    expect((await request(app).delete('/api/icon-types/harp').expect(404)).body.error).toBe(
      'There’s no such icon type. It may already be removed.',
    )
  })
})
