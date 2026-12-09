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
 * never duplicates them. Suggested icons the agent made but nobody accepted are left out: only
 * accepted icons are stored. Returns the saved plan.
 */
export function savePlan(id, { name, icons }, fetchImpl = fetch) {
  return request(
    planUrl(id),
    {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name,
        icons: icons.filter((i) => !i.suggested).map(onlyStoredFields),
      }),
    },
    fetchImpl,
  )
}

/** Renames a plan and leaves its icons as they are (PATCH, so it can't undo another save). */
export function renamePlan(id, name, fetchImpl = fetch) {
  return request(
    planUrl(id),
    {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name }),
    },
    fetchImpl,
  )
}

/** Deletes a plan, its icons and its PDF. */
export function deletePlan(id, fetchImpl = fetch) {
  return request(planUrl(id), { method: 'DELETE' }, fetchImpl)
}

/** The text printed on one page with positions in percent: the rooms the agent can name. */
export async function fetchLabels(id, page, fetchImpl = fetch) {
  const { labels, rooms } = await request(`${planUrl(id)}/pages/${page}/labels`, {}, fetchImpl)
  return { labels, rooms }
}

/**
 * Asks the agent for suggested icons on one page. Returns { suggestions, question, answers,
 * reply, stopped_at_limit, turn_limit }. Nothing is saved. When answering the agent's question,
 * pass `followUp`: { question, answer, placed: [{ icon_type, room }] }. `signal` (an
 * AbortSignal) lets Stop cancel it; a cancelled request rejects with `cancelled: true`.
 */
export async function askAgent(
  id,
  { page, instruction, followUp = null },
  { signal } = {},
  fetchImpl = fetch,
) {
  try {
    return await request(
      `${planUrl(id)}/agent`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ page, instruction, ...(followUp && { follow_up: followUp }) }),
        signal,
      },
      fetchImpl,
    )
  } catch (err) {
    if (signal?.aborted) throw Object.assign(new Error('Stopped.'), { status: 0, cancelled: true })
    throw err
  }
}

const onlyStoredFields = ({ page_number, icon_type, position_x, position_y }) => ({
  page_number,
  icon_type,
  position_x,
  position_y,
})

// Sends one request and returns its JSON, or throws the API's sentence (the icon types API uses it too).
export async function request(url, options, fetchImpl) {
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

/**
 * Uploads a new plan: the PDF and its name. Unlike fetch, XMLHttpRequest reports how much of the
 * file has gone, so the bar can show the true ratio ("0.7 of 1.2MB").
 * Returns { promise, cancel }: the promise gives the new plan, or rejects with the API's sentence
 * (`status` as above); after cancel() it rejects with `cancelled: true`.
 * `onProgress(sentBytes, totalBytes)` is called as the upload goes.
 */
export function uploadPlan({ name, file, onProgress = () => {} }, Xhr = XMLHttpRequest) {
  const xhr = new Xhr()
  const promise = new Promise((resolve, reject) => {
    xhr.open('POST', '/api/plans')
    xhr.responseType = 'json'
    xhr.upload.onprogress = (event) => onProgress(event.loaded, event.total)
    xhr.onload = () => {
      if (xhr.status === 201) return resolve(xhr.response)
      const message = xhr.response?.error ?? `The server answered ${xhr.status}. Try again.`
      reject(Object.assign(new Error(message), { status: xhr.status }))
    }
    xhr.onerror = () => reject(Object.assign(new Error(OFFLINE), { status: 0 }))
    xhr.onabort = () =>
      reject(Object.assign(new Error('Upload cancelled.'), { status: 0, cancelled: true }))
    const form = new FormData()
    form.append('name', name)
    form.append('pdf', file)
    xhr.send(form)
  })
  return { promise, cancel: () => xhr.abort() }
}
