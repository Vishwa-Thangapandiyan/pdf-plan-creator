import { ICON_TYPES } from './icon-types.js'

// All the SQL for plans and their icons. The routes call these functions and never write SQL
// themselves, so every query the app runs is in this one file. Values always travel as
// parameters ($1, $2), never pasted into the SQL text.

export function createPlanStore(db) {
  return {
    // Every plan, the most recently saved first, with how many icons of each type it has.
    async list() {
      const { rows } = await db.query(`
        SELECT p.*,
               COALESCE((SELECT jsonb_object_agg(icon_type, n)
                         FROM (SELECT icon_type, count(*)::int AS n
                               FROM plan_icons WHERE plan_id = p.id
                               GROUP BY icon_type) AS c), '{}') AS counts
        FROM plans AS p
        ORDER BY p.updated_at DESC, p.id DESC`)
      return rows.map((row) => {
        const icon_counts = Object.fromEntries(ICON_TYPES.map((t) => [t, row.counts[t] ?? 0]))
        const icon_count = Object.values(icon_counts).reduce((a, b) => a + b, 0)
        return { ...planJson(row), icon_counts, icon_count }
      })
    },

    // One plan with all its icons, or null if there's no such plan.
    async get(id) {
      const { rows } = await db.query('SELECT * FROM plans WHERE id = $1', [id])
      if (rows.length === 0) return null
      return { ...planJson(rows[0]), icons: await iconsOf(db, id) }
    },

    // The plan's row as stored, including what the API keeps to itself (pdf_file_path) and
    // what a save is checked against (page_count). Null if there's no such plan.
    async stored(id) {
      const { rows } = await db.query('SELECT * FROM plans WHERE id = $1', [id])
      return rows[0] ?? null
    },

    async create({ name, pdfFileName, pageCount }) {
      const { rows } = await db.query(
        'INSERT INTO plans (name, pdf_file_path, page_count) VALUES ($1, $2, $3) RETURNING *',
        [name, pdfFileName, pageCount],
      )
      return { ...planJson(rows[0]), icons: [] }
    },

    // Saving: set the name and replace all the plan's icons with `icons`, in one transaction.
    // Either all of it is saved or none of it is, so a failed save never leaves a plan
    // with half its icons, and saving twice never duplicates them. Null if there's no such plan.
    // Renames a plan and leaves its icons alone (the dashboard's Rename). Null if there's no such plan.
    async rename(id, name) {
      const { rows } = await db.query(
        'UPDATE plans SET name = $2, updated_at = now() WHERE id = $1 RETURNING *',
        [id, name],
      )
      return rows.length ? { ...planJson(rows[0]), icons: await iconsOf(db, id) } : null
    },

    async save(id, { name, icons }) {
      const client = await db.connect() // a transaction needs one connection for every statement
      try {
        await client.query('BEGIN')
        // This also locks the plan's row until COMMIT, so two saves at once happen one after the other.
        const { rows } = await client.query(
          'UPDATE plans SET name = $2, updated_at = now() WHERE id = $1 RETURNING *',
          [id, name],
        )
        if (rows.length === 0) {
          await client.query('ROLLBACK')
          return null
        }
        await client.query('DELETE FROM plan_icons WHERE plan_id = $1', [id])
        // One INSERT for all the icons: unnest() turns the four lists into rows.
        await client.query(
          `INSERT INTO plan_icons (plan_id, page_number, icon_type, position_x, position_y)
           SELECT $1, * FROM unnest($2::int[], $3::text[], $4::numeric[], $5::numeric[])`,
          [
            id,
            icons.map((i) => i.page_number),
            icons.map((i) => i.icon_type),
            icons.map((i) => i.position_x),
            icons.map((i) => i.position_y),
          ],
        )
        const saved = { ...planJson(rows[0]), icons: await iconsOf(client, id) }
        await client.query('COMMIT')
        return saved
      } catch (err) {
        // If even ROLLBACK fails (the connection dropped), report the error that started it.
        await client.query('ROLLBACK').catch(() => {})
        throw err
      } finally {
        client.release()
      }
    },

    // Deletes the plan (its icons go with it: ON DELETE CASCADE) and returns the name of its
    // PDF file so the caller can remove that too. Null if there's no such plan.
    async remove(id) {
      const { rows } = await db.query('DELETE FROM plans WHERE id = $1 RETURNING pdf_file_path', [
        id,
      ])
      return rows[0]?.pdf_file_path ?? null
    },
  }
}

async function iconsOf(db, planId) {
  const { rows } = await db.query(
    `SELECT id, page_number, icon_type, position_x, position_y
     FROM plan_icons WHERE plan_id = $1 ORDER BY page_number, id`,
    [planId],
  )
  return rows
}

// What the API sends for a plan. Where its PDF is kept on the server stays private; the
// browser gets the address to load it from instead.
function planJson(row) {
  return {
    id: row.id,
    name: row.name,
    page_count: row.page_count,
    pdf_url: `/api/plans/${row.id}/pdf`,
    created_at: row.created_at,
    updated_at: row.updated_at,
  }
}
