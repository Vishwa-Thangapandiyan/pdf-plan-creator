// Reads settings from environment variables (loaded from ../.env by `node --env-file`).
// Everything the server needs is checked here once, so a missing setting fails at start-up
// with a clear message instead of halfway through a request.

export function loadConfig(env = process.env) {
  const missing = ['DATABASE_URL'].filter((name) => !env[name]);
  if (missing.length) {
    throw new Error(
      `Missing setting: ${missing.join(', ')}. Copy .env.example to .env in the project root and fill it in.`,
    );
  }
  return {
    port: Number(env.PORT) || 3000,
    databaseUrl: env.DATABASE_URL,
  };
}
