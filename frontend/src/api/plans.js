// Calls to the plans API (docs/learn/API.md). Each one returns the JSON the API sends, or throws an
// Error whose message is a sentence the screen can show as it is, and whose `status` is the HTTP
// status (0 when the server didn't answer).

const OFFLINE = 'The server isn’t answering. Check that it’s running, then try again.'

/**
 * Opens one plan: its name, page count and icons.
 * @param {number | string} id
 * @param {typeof fetch} fetchImpl  passed in so tests can use a fake
 */
export async function fetchPlan(id, fetchImpl = fetch) {
  return request(`/api/plans/${encodeURIComponent(id)}`, fetchImpl)
}

async function request(url, fetchImpl) {
  let res
  try {
    res = await fetchImpl(url)
  } catch {
    throw Object.assign(new Error(OFFLINE), { status: 0 })
  }
  const body = await res.json().catch(() => null)
  if (!res.ok) {
    const message = body?.error ?? `The server answered ${res.status}. Try again.`
    throw Object.assign(new Error(message), { status: res.status })
  }
  return body
}
