import { loadConfig } from './config.js';
import { createPool } from './db.js';
import { createApp } from './app.js';

// Start-up: read settings, open the database pool, build the app, listen on the port.
const config = loadConfig();
const db = createPool(config.databaseUrl);
const app = createApp({ db });

const server = app.listen(config.port, () => {
  console.log(`Plan Creator API on http://localhost:${config.port} (health: /api/health)`);
});

// Ctrl+C or a container stop: finish open requests, close the pool, then exit.
for (const signal of ['SIGINT', 'SIGTERM']) {
  process.on(signal, () => {
    server.close(() => db.end().then(() => process.exit(0)));
  });
}
