import { createHash } from 'node:crypto'
import { HttpError } from './http-error.js'
import { ICON_TYPES } from './icon-types.js'

// Icon types of your own (#29): "Piano", made by the agent when no icon type fits an instruction,
// or by a person from the palette's find box. They live in the icon_types table beside the 22
// built-in ones (migration 004), and are drawn as a square with up to 3 letters ("PNO").
// All the SQL for them is here, as plan-store.js holds the SQL for plans.

export const LABEL_MAX = 40 // the same limit as the check on icon_types.label
export const OWN_TYPES_MAX = 100 // enough for any home; stops a runaway agent filling the list

const LABEL_HELP = 'Name the icon type in 1 to 40 letters, like “Piano” or “Water tank”.'

// "  water   tank " → "Water tank". Letters of any language (with their accents and vowel signs), digits, spaces and - ' & / ( ) .
// Throws an HttpError (400) a person can act on.
export function cleanLabel(raw) {
  if (typeof raw !== 'string') throw new HttpError(400, LABEL_HELP)
  const label = raw.trim().replace(/\s+/g, ' ')
  if (!label || [...label].length > LABEL_MAX) throw new HttpError(400, LABEL_HELP)
  if (!/^[\p{L}\p{M}\p{N} '&/().-]+$/u.test(label) || !/\p{L}/u.test(label)) {
    throw new HttpError(400, LABEL_HELP)
  }
  // "piano" → "Piano"; a name with capitals of its own ("iPad") is left as typed
  return label === label.toLowerCase() ? label[0].toUpperCase() + label.slice(1) : label
}

// The key an icon is saved with: "Water tank" → "water_tank". A name with no Latin letters gets a
// short fingerprint instead ("पियानो" → "own_3f1a9c2e"), so every label has a key.
export function keyFor(label) {
  const plain = label
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '') // é → e
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 40)
    .replace(/_+$/, '')
  if (/^[a-z]/.test(plain)) return plain
  return `own_${createHash('sha1').update(label).digest('hex').slice(0, 8)}`
}

// The letters drawn on the square: the ones asked for ("pno" → "PNO"), else the first letters of
// the words ("Water tank" → "WT"), else the first three of one word ("Piano" → "PIA").
export function shortFor(label, asked) {
  const given = typeof asked === 'string' ? asked.toUpperCase().replace(/[^A-Z0-9]/g, '') : ''
  if (given) return given.slice(0, 3)
  const latin = (text) =>
    text
      .normalize('NFKD')
      .toUpperCase()
      .replace(/[^A-Z0-9]/g, '')
  const words = label
    .split(/[\s/-]+/)
    .map(latin)
    .filter(Boolean)
  if (words.length > 1)
    return words
      .map((word) => word[0])
      .join('')
      .slice(0, 3)
  return (words[0] || 'NEW').slice(0, 3)
}

export function createIconTypeStore(db) {
  return {
    // Your own icon types, the oldest first: { key, label, short }.
    async own() {
      const { rows } = await db.query(
        'SELECT key, label, short FROM icon_types WHERE NOT builtin ORDER BY created_at, key',
      )
      return rows
    },

    // The key of every icon type an icon may have: the 22, then your own.
    async keys() {
      return [...ICON_TYPES, ...(await this.own()).map((type) => type.key)]
    },

    // Makes an icon type, or finds the one that already has this name ("piano" finds "Piano";
    // "sofa" finds the built-in Sofa). Returns { type: { key, label, short, builtin }, made }.
    async make(rawLabel, rawShort) {
      const label = cleanLabel(rawLabel)
      const key = keyFor(label)
      const same = async () => {
        const { rows } = await db.query(
          `SELECT key, label, short, builtin FROM icon_types
           WHERE lower(btrim(label)) = lower($1) OR key = $2 LIMIT 1`,
          [label, key],
        )
        return rows[0]
      }
      const found = await same()
      if (found) return { type: found, made: false }

      const { rows: counted } = await db.query(
        'SELECT count(*)::int AS n FROM icon_types WHERE NOT builtin',
      )
      if (counted[0].n >= OWN_TYPES_MAX) {
        throw new HttpError(
          409,
          `There are ${OWN_TYPES_MAX} icon types of your own, the most there can be. Remove one you don’t use, then try again.`,
        )
      }
      const { rows } = await db.query(
        `INSERT INTO icon_types (key, label, short) VALUES ($1, $2, $3)
         ON CONFLICT DO NOTHING RETURNING key, label, short, builtin`,
        [key, label, shortFor(label, rawShort)],
      )
      // Nothing inserted: someone made the same type a moment ago, so use theirs.
      return rows[0] ? { type: rows[0], made: true } : { type: await same(), made: false }
    },

    // Removes one of your own icon types, if no plan uses it.
    async remove(key) {
      const { rows } = await db.query('SELECT label, builtin FROM icon_types WHERE key = $1', [key])
      const type = rows[0]
      if (!type) throw new HttpError(404, 'There’s no such icon type. It may already be removed.')
      if (type.builtin) {
        throw new HttpError(
          400,
          `${type.label} is one of the 22 icon types that come with the app, so it can’t be removed.`,
        )
      }
      const inUse = (plans) =>
        new HttpError(
          409,
          `${type.label} is on ${plans === 1 ? 'a plan' : `${plans} plans`}, so it stays. Delete those icons and save, then remove it.`,
        )
      const { rows: used } = await db.query(
        'SELECT count(DISTINCT plan_id)::int AS n FROM plan_icons WHERE icon_type = $1',
        [key],
      )
      if (used[0].n > 0) throw inUse(used[0].n)
      try {
        await db.query('DELETE FROM icon_types WHERE key = $1', [key])
      } catch (err) {
        // 23503: a plan was saved with it in the moment between the two queries
        if (err.code === '23503') throw inUse(1)
        throw err
      }
    },
  }
}
