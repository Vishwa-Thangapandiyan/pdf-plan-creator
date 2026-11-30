import { createPool } from '../../src/db.js'
import { migrate } from '../../src/migrate.js'

// Gives a test file a pool on the test database with freshly made, empty tables.
// It deletes everything in that database first, so it refuses any database whose
// name doesn't end in _test: your real plans can never be wiped by a test run.
export async function freshTestDatabase() {
  const url = process.env.TEST_DATABASE_URL
  if (!url) {
    throw new Error(
      'TEST_DATABASE_URL is not set: run the tests with `npm test` (it loads ../.env).',
    )
  }
  const name = new URL(url).pathname.slice(1)
  if (!name.endsWith('_test')) {
    throw new Error(`Refusing to reset "${name}": the test database's name must end in _test.`)
  }

  const db = createPool(url)
  await db.query('DROP SCHEMA public CASCADE; CREATE SCHEMA public;')
  await migrate(db, { log: () => {} })
  return db
}
