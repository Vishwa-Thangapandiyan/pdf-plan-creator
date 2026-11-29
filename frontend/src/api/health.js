// Asks the API whether it and the database are up, and turns the answer into words.

/**
 * @param {typeof fetch} fetchImpl  passed in so tests can use a fake
 * @returns {Promise<{ state: 'ok' | 'degraded' | 'offline', text: string }>}
 */
export async function fetchHealth(fetchImpl = fetch) {
  try {
    const res = await fetchImpl('/api/health')
    const body = await res.json()
    return describeHealth(body)
  } catch {
    return describeHealth(null)
  }
}

/** @param {{ status: string, database: string } | null} body */
export function describeHealth(body) {
  if (!body) {
    return {
      state: 'offline',
      text: 'The server isn’t answering. Start it with: npm run dev --prefix backend',
    }
  }
  if (body.status === 'ok') {
    return { state: 'ok', text: 'Server running · database connected' }
  }
  return {
    state: 'degraded',
    text: 'Server running · the database isn’t reachable. Start it with: podman compose up -d',
  }
}
