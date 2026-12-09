// The pictures of icons on the plan, drawn by Konva (a canvas library) above the PDF.
// A canvas can't use the icon sprite's <use href> directly, so each icon type is built once into
// a small standalone SVG image from its symbol in public/icons.svg, in the same style as the
// design prototype: safety icons are IS 16451 tiles (a white symbol on a red or green square,
// ADR 0004); everyday icons are ink glyphs with a white halo so they read on top of plan lines.
import { ICON_TYPES } from '@/icon-types'

export const TILE = 28 // CSS pixels, the size of a safety tile on the plan
export const GLYPH = 28 // CSS pixels, an ink glyph with its halo

const COLOURS = { red: '#b3261e', green: '#1d7348', ink: '#131416' } // tokens.css --safety-*, --text

/** A standalone SVG for one icon type, given its symbol's inner markup from the sprite. */
export function glyphSvg(type, symbolMarkup) {
  const { kind, bold, short } = ICON_TYPES[type]
  if (kind === 'custom') return ownGlyphSvg(short)
  const lines = 'fill="none" stroke-linecap="round" stroke-linejoin="round"'
  if (kind === 'ink') {
    // 24-unit symbol with 2 units of room around it for the halo
    return (
      `<svg xmlns="http://www.w3.org/2000/svg" width="${GLYPH}" height="${GLYPH}" viewBox="-2 -2 28 28">` +
      `<g ${lines} stroke="#fff" stroke-width="6">${symbolMarkup}</g>` +
      `<g ${lines} stroke="${COLOURS.ink}" stroke-width="1.75">${symbolMarkup}</g></svg>`
    )
  }
  // a 20px symbol centred on a 28px square, as .tile in the prototype (the first aid cross is bolder)
  const stroke = bold ? 3 : 2
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" width="${TILE}" height="${TILE}" viewBox="0 0 ${TILE} ${TILE}">` +
    `<rect width="${TILE}" height="${TILE}" rx="3" fill="${COLOURS[kind]}"/>` +
    `<svg x="4" y="4" width="20" height="20" viewBox="0 0 24 24">` +
    `<g ${lines} stroke="#fff" stroke-width="${stroke}">${symbolMarkup}</g></svg></svg>`
  )
}

// Your own icon type (#29): its letters on a white square with an ink edge, like .tile-custom.
// An SVG drawn as an image can't use the page's web font, so it names a common sans-serif.
// `short` is 1–3 capital letters or digits (the API makes sure), so it needs no escaping.
export function ownGlyphSvg(short) {
  const half = TILE / 2
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" width="${TILE}" height="${TILE}" viewBox="0 0 ${TILE} ${TILE}">` +
    `<rect x="0.75" y="0.75" width="${TILE - 1.5}" height="${TILE - 1.5}" rx="3" fill="#fff" stroke="${COLOURS.ink}" stroke-width="1.5"/>` +
    `<text x="${half}" y="${half}" text-anchor="middle" dominant-baseline="central" ` +
    `font-family="IBM Plex Sans, Arial, Helvetica, sans-serif" font-size="10" font-weight="600" fill="${COLOURS.ink}">${short}</text></svg>`
  )
}

const owned = new Map() // "PNO" → the promise of its loaded <img>
/** The picture of one of your own icon types, built once per set of letters. */
export function loadOwnGlyph(short) {
  if (!owned.has(short)) {
    owned.set(
      short,
      loadImage(ownGlyphSvg(short)).catch((err) => {
        owned.delete(short)
        throw err
      }),
    )
  }
  return owned.get(short)
}

/** The symbols of `sprite` (the text of icons.svg) for every icon type, keyed by type. */
export function symbolsFrom(sprite) {
  const doc = new DOMParser().parseFromString(sprite, 'image/svg+xml')
  return Object.fromEntries(
    Object.entries(ICON_TYPES)
      .filter(([, { kind }]) => kind !== 'custom')
      .map(([type, { symbol }]) => [type, doc.getElementById(`i-${symbol}`)?.innerHTML ?? '']),
  )
}

function loadImage(svg) {
  return new Promise((resolve, reject) => {
    const image = new Image()
    image.onload = () => resolve(image)
    image.onerror = () => reject(new Error('An icon picture failed to load.'))
    image.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`
  })
}

let loading = null
/**
 * The 22 built-in icon types' pictures as loaded <img>s, keyed by type. Built once, then shared.
 * Your own icon types come from loadOwnGlyph(), as they appear.
 */
export function loadGlyphs(fetchImpl = fetch) {
  loading ??= fetchImpl(`${import.meta.env.BASE_URL}icons.svg`)
    .then((res) => {
      if (!res.ok) throw new Error(`icons.svg answered ${res.status}`)
      return res.text()
    })
    .then(async (sprite) => {
      const symbols = symbolsFrom(sprite)
      const entries = await Promise.all(
        Object.keys(symbols).map(async (type) => [
          type,
          await loadImage(glyphSvg(type, symbols[type])),
        ]),
      )
      return Object.fromEntries(entries)
    })
    .catch((err) => {
      loading = null // let the next editor that opens try again
      throw err
    })
  return loading
}
