import { describe, it, expect, beforeAll, afterAll } from 'vitest'
import { ICON_TYPES } from '../src/icon-types.js'
import { migrate } from '../src/migrate.js'
import { freshTestDatabase } from './helpers/test-db.js'

// The tables themselves refuse bad data, so a bug in the API can't store an icon off the page.
describe('migrations: plans and plan_icons', () => {
  let db
  beforeAll(async () => {
    db = await freshTestDatabase()
  })
  afterAll(() => db?.end())

  async function insertPlan(name = 'Sai Residency') {
    const { rows } = await db.query(
      'INSERT INTO plans (name, pdf_file_path) VALUES ($1, $2) RETURNING id',
      [name, 'uploads/sai.pdf'],
    )
    return rows[0].id
  }

  function insertIcon(planId, { page = 1, type = 'sofa', x = 35, y = 45 } = {}) {
    return db.query(
      `INSERT INTO plan_icons (plan_id, page_number, icon_type, position_x, position_y)
       VALUES ($1, $2, $3, $4, $5) RETURNING *`,
      [planId, page, type, x, y],
    )
  }

  it('records the migration, and running it again applies nothing', async () => {
    const { rows } = await db.query('SELECT name FROM schema_migrations')
    expect(rows.map((r) => r.name)).toEqual([
      '001_plans_and_icons.sql',
      '002_plan_page_count.sql',
      '003_more_icon_types.sql',
      '004_icon_types_table.sql',
    ])
    expect(await migrate(db, { log: () => {} })).toEqual([])
  })

  it('stores a plan with an id and both timestamps', async () => {
    const id = await insertPlan()
    const { rows } = await db.query('SELECT * FROM plans WHERE id = $1', [id])
    expect(rows[0]).toMatchObject({ id, name: 'Sai Residency', pdf_file_path: 'uploads/sai.pdf' })
    expect(rows[0].created_at).toBeInstanceOf(Date)
    expect(rows[0].updated_at).toBeInstanceOf(Date)
  })

  it('allows two plans with the same name', async () => {
    await insertPlan('Same name')
    await expect(insertPlan('Same name')).resolves.toBeTypeOf('number')
  })

  it.each([[''], ['   '], ['x'.repeat(121)]])('refuses the plan name %j', async (name) => {
    await expect(insertPlan(name)).rejects.toThrow(/plans_name_check/)
  })

  it('stores positions exactly, to 4 decimal places, and reads them back as numbers', async () => {
    const planId = await insertPlan()
    const { rows } = await insertIcon(planId, { x: 35.1234, y: 0 })
    expect(rows[0].position_x).toBe(35.1234)
    expect(rows[0].position_y).toBe(0)
    const edge = await insertIcon(planId, { x: 100, y: 100 })
    expect(edge.rows[0].position_x).toBe(100)
  })

  it.each([
    ['x below 0', { x: -0.0001 }, /plan_icons_position_x_check/],
    ['x above 100', { x: 100.0001 }, /plan_icons_position_x_check/],
    ['y above 100', { y: 250 }, /plan_icons_position_y_check/],
    ['page 0', { page: 0 }, /plan_icons_page_number_check/],
    ['an unknown icon type', { type: 'lamp' }, /plan_icons_icon_type_fkey/],
  ])('refuses an icon with %s', async (_label, icon, constraint) => {
    const planId = await insertPlan()
    await expect(insertIcon(planId, icon)).rejects.toThrow(constraint)
  })

  it('accepts all 22 icon types (003 widened the six)', async () => {
    const planId = await insertPlan()
    for (const type of ICON_TYPES) await insertIcon(planId, { type })
    const { rows } = await db.query(
      'SELECT count(*)::int AS n FROM plan_icons WHERE plan_id = $1',
      [planId],
    )
    expect(rows[0].n).toBe(22)
  })

  it('refuses an icon for a plan that does not exist', async () => {
    await expect(insertIcon(999999)).rejects.toThrow(/plan_icons_plan_id_fkey/)
  })

  it("deletes a plan's icons when the plan is deleted", async () => {
    const planId = await insertPlan()
    await insertIcon(planId)
    await insertIcon(planId, { page: 2 })
    await db.query('DELETE FROM plans WHERE id = $1', [planId])
    const { rows } = await db.query(
      'SELECT count(*)::int AS n FROM plan_icons WHERE plan_id = $1',
      [planId],
    )
    expect(rows[0].n).toBe(0)
  })
})

describe('migrate()', () => {
  it('rolls back a file that fails, so none of it is applied', async () => {
    // A fake connection that fails on the migration's SQL and records every query.
    const queries = []
    const client = {
      query: async (sql) => {
        queries.push(sql.trim().split(/\s+/).slice(0, 2).join(' '))
        if (sql.includes('CREATE TABLE plans')) throw new Error('syntax error')
        return { rows: [] }
      },
      release: () => queries.push('released'),
    }
    const pool = { connect: async () => client }

    await expect(migrate(pool, { log: () => {} })).rejects.toThrow(
      'Migration 001_plans_and_icons.sql failed, so nothing in it was applied: syntax error',
    )
    expect(queries.slice(-4)).toEqual(['BEGIN', '-- 001:', 'ROLLBACK', 'released'])
  })
})
