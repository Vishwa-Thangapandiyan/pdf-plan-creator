import { loadConfig } from './config.js'
import { createPool } from './db.js'
import { createApp } from './app.js'
import { createChat } from './model/chat.js'

// Start-up: read settings, open the database pool, build the app, listen on the port.
const config = loadConfig()
const db = createPool(config.databaseUrl)
const app = createApp({
  db,
  uploadDir: config.uploadDir,
  maxUploadMb: config.maxUploadMb,
  staticDir: config.staticDir,
  chat: createChat(config.model), // a missing key is reported when the agent is used, not here
})

const server = app.listen(config.port, () => {
  if (config.staticDir) {
    // In Docker, port 3000 is inside the container; compose.yaml shows it on 8080.
    console.log(`Plan Creator on port ${config.port} (in Docker: http://localhost:8080)`)
  } else {
    console.log(`Plan Creator API on http://localhost:${config.port} (health: /api/health)`)
  }
})

// Ctrl+C or a container stop: stop taking requests, close the pool, then exit.
// If that takes longer than 5 seconds (a stuck request), exit anyway.
let stopping = false
function shutdown(signal) {
  if (stopping) return // a second Ctrl+C while we're already stopping
  stopping = true
  console.log(`${signal}: shutting down`)
  setTimeout(() => process.exit(1), 5000).unref()
  server.close(() => {
    db.end()
      .catch((err) => console.error('Closing the database pool failed:', err.message))
      .finally(() => process.exit(0))
  })
}
process.on('SIGINT', shutdown)
process.on('SIGTERM', shutdown)
