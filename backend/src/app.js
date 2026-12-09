import path from 'node:path'
import express from 'express'
import { healthRouter } from './routes/health.js'
import { plansRouter } from './routes/plans.js'
import { iconTypesRouter } from './routes/icon-types.js'
import { notFound, errorHandler } from './middleware/errors.js'

// Builds the Express app without starting it. server.js starts it on a port; the tests
// hand it to Supertest instead. Everything it depends on is passed in, so a test can use the
// test database (or a fake one) and a temporary uploads folder without changing any code here.
// staticDir (optional) is the built frontend: given it, one server serves the whole app, as in
// the Docker image. In development Vite serves the frontend instead, so it's left out.
// The icon pictures for the exported PDF (#24) come from the same sprite the editor uses: in the
// built frontend when there is one, else in frontend/public.
const DEV_SPRITE = new URL('../../frontend/public/icons.svg', import.meta.url)

export function createApp({ db, uploadDir, maxUploadMb, chat, staticDir }) {
  const sprite = staticDir ? path.join(staticDir, 'icons.svg') : DEV_SPRITE
  const app = express()

  app.disable('x-powered-by') // don't advertise the framework in every response
  app.use(express.json({ limit: '1mb' })) // read JSON request bodies into req.body

  app.use('/api', healthRouter({ db }))
  app.use('/api', plansRouter({ db, uploadDir, maxUploadMb, chat, sprite }))
  app.use('/api', iconTypesRouter({ db }))
  if (staticDir) serveFrontend(app, staticDir)

  app.use(notFound)
  app.use(errorHandler)
  return app
}

// Serves the built frontend: its files as they are, and index.html for every other page address
// (/plans/3/edit), because the Vue router, not the server, decides what those show.
// An unknown /api/... address, or a missing file (/assets/old.js), still gets a 404: sending the
// page in place of a script would only make the browser fail later with a stranger error.
function serveFrontend(app, staticDir) {
  const page = path.join(staticDir, 'index.html')
  app.use(express.static(staticDir))
  app.get('/{*splat}', (req, res, next) => {
    if (req.path === '/api' || req.path.startsWith('/api/')) return next()
    if (path.extname(req.path)) return next() // asked for a file that isn't there
    res.sendFile(page)
  })
}
