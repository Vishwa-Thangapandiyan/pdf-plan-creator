// npm run migrate: update the tables in DATABASE_URL (your plans database).
// Run it once after setup, and again whenever a new file appears in backend/migrations/.
import { loadConfig } from '../src/config.js'
import { createPool } from '../src/db.js'
import { migrate } from '../src/migrate.js'

const db = createPool(loadConfig().databaseUrl)
try {
  const applied = await migrate(db)
  if (applied.length === 0) console.log('The database is already up to date.')
} catch (err) {
  console.error(err.message)
  if (err.code === 'ECONNREFUSED' || err.message.includes('timeout')) {
    console.error('Is Postgres running? Start it with: podman compose up -d db')
  }
  process.exitCode = 1
} finally {
  await db.end()
}
