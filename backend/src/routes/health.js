import { Router } from 'express'

// How long the health check waits for Postgres before calling it unreachable.
const DB_TIMEOUT_MS = 2000

// GET /api/health: is the API up, and can it reach the database?
// 200 when both are fine, 503 ("service unavailable") when the database can't be reached.
export function healthRouter({ db }) {
  const router = Router()

  router.get('/health', async (req, res) => {
    const database = await checkDatabase(db)
    const ok = database === 'connected'
    res.status(ok ? 200 : 503).json({
      status: ok ? 'ok' : 'degraded',
      api: 'running',
      database,
    })
  })

  return router
}

// Answers within 2 seconds either way. If Postgres is stuck, the query we stop waiting for is ended
// by the pool's own timeouts (backend/src/db.js), so repeated checks can't use up the pool.
async function checkDatabase(db) {
  let timer
  const timeout = new Promise((_, reject) => {
    timer = setTimeout(() => reject(new Error('timed out')), DB_TIMEOUT_MS)
  })
  try {
    await Promise.race([db.query('SELECT 1'), timeout])
    return 'connected'
  } catch {
    return 'unreachable'
  } finally {
    clearTimeout(timer)
  }
}
