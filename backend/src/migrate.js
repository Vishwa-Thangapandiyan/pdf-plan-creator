import { readdir, readFile } from 'node:fs/promises'

const MIGRATIONS_DIR = new URL('../migrations/', import.meta.url)

// Brings the database's tables up to date. Each file in backend/migrations/ runs once, in name
// order, inside its own transaction: it either applies completely or not at all. The table
// schema_migrations remembers which files have run, so running this again only applies new ones.
// Returns the names of the files it applied.
export async function migrate(pool, { log = console.log } = {}) {
  // A transaction needs every statement on the same connection, so borrow one from the pool.
  const client = await pool.connect()
  try {
    await client.query(`
      CREATE TABLE IF NOT EXISTS schema_migrations (
        name       text PRIMARY KEY,
        applied_at timestamptz NOT NULL DEFAULT now()
      )`)
    const { rows } = await client.query('SELECT name FROM schema_migrations')
    const done = new Set(rows.map((row) => row.name))

    const files = (await readdir(MIGRATIONS_DIR)).filter((f) => f.endsWith('.sql')).sort()
    const applied = []
    for (const file of files) {
      if (done.has(file)) continue
      const sql = await readFile(new URL(file, MIGRATIONS_DIR), 'utf8')
      try {
        await client.query('BEGIN')
        await client.query(sql) // a file can hold several statements (no parameters)
        await client.query('INSERT INTO schema_migrations (name) VALUES ($1)', [file])
        await client.query('COMMIT')
      } catch (err) {
        await client.query('ROLLBACK').catch(() => {}) // keep the original error if this fails too
        throw new Error(`Migration ${file} failed, so nothing in it was applied: ${err.message}`, {
          cause: err,
        })
      }
      applied.push(file)
      log(`Applied migration ${file}`)
    }
    return applied
  } finally {
    client.release() // hand the connection back to the pool
  }
}
