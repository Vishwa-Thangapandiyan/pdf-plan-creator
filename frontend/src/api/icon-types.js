// Calls to the icon types API (docs/learn/API.md): your own icon types (#29). Errors are thrown as
// in plans.js: a sentence the screen can show, and the HTTP status.
import { request } from './plans.js'

/** Your own icon types, the oldest first: [{ key, label, short }]. */
export async function listIconTypes(fetchImpl = fetch) {
  return (await request('/api/icon-types', {}, fetchImpl)).icon_types
}

/**
 * Makes an icon type called `label`, or gives back the one that already has that name ("piano"
 * gives back Piano; "sofa" the built-in Sofa). Returns { icon_type, made }.
 */
export function makeIconType(label, fetchImpl = fetch) {
  return request(
    '/api/icon-types',
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ label }),
    },
    fetchImpl,
  )
}

/** Removes one of your own icon types. Refused (409) while a plan uses it. */
export function removeIconTypeOnServer(key, fetchImpl = fetch) {
  return request(`/api/icon-types/${encodeURIComponent(key)}`, { method: 'DELETE' }, fetchImpl)
}
