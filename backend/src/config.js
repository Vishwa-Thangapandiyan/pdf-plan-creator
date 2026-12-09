import path from 'node:path'
import { fileURLToPath } from 'node:url'

// Reads settings from environment variables (loaded from ../.env by `node --env-file`).
// Everything the server needs is checked here once, so a bad setting fails at start-up
// with a clear message instead of halfway through a request.

const FIX = 'Copy .env.example to .env in the project root and fill it in.'
const PROJECT_ROOT = fileURLToPath(new URL('../../', import.meta.url))

export function loadConfig(env = process.env) {
  if (!env.DATABASE_URL) {
    throw new Error(`Missing setting: DATABASE_URL. ${FIX}`)
  }
  const port = env.PORT === undefined || env.PORT === '' ? 3000 : Number(env.PORT)
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error(`PORT must be a whole number from 1 to 65535 (it is "${env.PORT}").`)
  }
  // The spec asks for 5MB; floor plans are often larger, so the project allows 20MB.
  const maxUploadMb = env.MAX_UPLOAD_MB ? Number(env.MAX_UPLOAD_MB) : 20
  if (!(maxUploadMb > 0)) {
    throw new Error(
      `MAX_UPLOAD_MB must be a number of megabytes above 0 (it is "${env.MAX_UPLOAD_MB}").`,
    )
  }
  return {
    port,
    databaseUrl: env.DATABASE_URL,
    // Relative to the project root, wherever the server is started from.
    uploadDir: path.resolve(PROJECT_ROOT, env.UPLOAD_DIR || 'backend/uploads'),
    maxUploadMb,
    // The built frontend, served by this server (the Docker image sets it). Unset in development,
    // where Vite serves the frontend.
    staticDir: env.STATIC_DIR ? path.resolve(PROJECT_ROOT, env.STATIC_DIR) : null,
    model: modelSettings(env),
  }
}

// Which model the agent talks to (ADR 0003). A missing key isn't an error here: the rest of
// the app works without the agent, and the agent says what's missing when it's first used.
function modelSettings(env) {
  const provider = env.MODEL_PROVIDER || 'nim'
  if (provider === 'nim') {
    return {
      provider,
      baseUrl: env.NIM_BASE_URL || 'https://integrate.api.nvidia.com/v1',
      modelId: env.MODEL_ID || 'nvidia/nemotron-3.5-super-vl-120b-a12b',
      apiKey: env.NVIDIA_API_KEY || '',
    }
  }
  if (provider === 'ollama') {
    return {
      provider,
      baseUrl: env.OLLAMA_BASE_URL || 'http://localhost:11434/v1',
      modelId: env.OLLAMA_MODEL_ID || 'qwen3-vl:4b',
      apiKey: '',
    }
  }
  throw new Error(`MODEL_PROVIDER must be "nim" or "ollama" (it is "${provider}").`)
}
