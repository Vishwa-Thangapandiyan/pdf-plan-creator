// Calls to the plans API (docs/learn/API.md). Each one returns the JSON the API sends, or throws an
// Error whose message is a sentence the screen can show as it is, and whose `status` is the HTTP
// status (0 when the server didn't answer). `fetchImpl` is passed in so tests can use a fake.

const OFFLINE = 'The server isn’t answering. Check that it’s running, then try again.'
const planUrl = (id) => `/api/plans/${encodeURIComponent(id)}`

/** Every plan, the most recently saved first, with its icon counts (the dashboard). */
export function listPlans(fetchImpl = fetch) {
  return request('/api/plans', {}, fetchImpl)
}

/** One plan: its name, page count and icons. */
export function fetchPlan(id, fetchImpl = fetch) {
  return request(planUrl(id), {}, fetchImpl)
}

/** A new plan made from the sample PDF; returns the new plan. */
export function createSamplePlan(fetchImpl = fetch) {
  return request('/api/plans/sample', { method: 'POST' }, fetchImpl)
}

/**
 * Saves a plan's name and all its icons; the icons sent replace the stored ones, so saving twice
 * never duplicates them. Returns the saved plan.
 */
export function savePlan(id, { name, icons }, fetchImpl = fetch) {
  return request(
    planUrl(id),
    {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name, icons: icons.map(onlyStoredFields) }),
    },
    fetchImpl,
  )
}

/**
 * Renames a plan from the dashboard. The API saves a name together with the icons, so this reads
 * the plan's icons first and sends them back unchanged.
 */
export async function renamePlan(id, name, fetchImpl = fetch) {
  const plan = await fetchPlan(id, fetchImpl)
  return savePlan(id, { name, icons: plan.icons }, fetchImpl)
}

/** Deletes a plan, its icons and its PDF. */
export function deletePlan(id, fetchImpl = fetch) {
  return request(planUrl(id), { method: 'DELETE' }, fetchImpl)
}

const onlyStoredFields = ({ page_number, icon_type, position_x, position_y }) => ({
  page_number,
  icon_type,
  position_x,
  position_y,
})

async function request(url, options, fetchImpl) {
  let res
  try {
    res = await (options.method ? fetchImpl(url, options) : fetchImpl(url))
  } catch {
    throw Object.assign(new Error(OFFLINE), { status: 0 })
  }
  if (res.status === 204) return null
  const body = await res.json().catch(() => null)
  if (!res.ok) {
    const message = body?.error ?? `The server answered ${res.status}. Try again.`
    throw Object.assign(new Error(message), { status: res.status })
  }
  return body
}
