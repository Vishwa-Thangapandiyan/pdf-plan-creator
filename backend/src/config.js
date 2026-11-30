// Reads settings from environment variables (loaded from ../.env by `node --env-file`).
// Everything the server needs is checked here once, so a bad setting fails at start-up
// with a clear message instead of halfway through a request.

const FIX = 'Copy .env.example to .env in the project root and fill it in.'

export function loadConfig(env = process.env) {
  if (!env.DATABASE_URL) {
    throw new Error(`Missing setting: DATABASE_URL. ${FIX}`)
  }
  const port = env.PORT === undefined || env.PORT === '' ? 3000 : Number(env.PORT)
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error(`PORT must be a whole number from 1 to 65535 (it is "${env.PORT}").`)
  }
  return { port, databaseUrl: env.DATABASE_URL }
}
