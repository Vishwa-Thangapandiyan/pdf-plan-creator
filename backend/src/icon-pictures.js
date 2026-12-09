// The picture of each icon type, as the exported PDF draws it (#24). The same three looks as the
// editor (frontend/src/editor/glyphs.js): safety signs are a white symbol on a red or green
// square (IS 16451), everyday types an ink symbol with a white halo, and your own icon types
// (#29) their letters on a white square. Each picture is a small SVG, 28 units square, built
// from the symbol's shapes in the shared sprite (frontend/public/icons.svg).

// How each built-in type is drawn: its symbol in the sprite, its look, and a heavier line for
// the first aid cross. The editor has the same table (frontend/src/icon-types.js); a frontend
// test checks the two agree.
export const PICTURES = {
  fire_extinguisher: { symbol: 'ext', kind: 'red' },
  fire_alarm: { symbol: 'alarm', kind: 'red' },
  smoke_detector: { symbol: 'smoke', kind: 'red' },
  first_aid: { symbol: 'aid', kind: 'green', bold: true },
  emergency_exit: { symbol: 'exit', kind: 'green' },
  assembly_point: { symbol: 'assembly', kind: 'green' },
  sofa: { symbol: 'sofa', kind: 'ink' },
  tv: { symbol: 'tv', kind: 'ink' },
  bed: { symbol: 'bed', kind: 'ink' },
  dining_table: { symbol: 'dining', kind: 'ink' },
  wardrobe: { symbol: 'wardrobe', kind: 'ink' },
  plant: { symbol: 'plant', kind: 'ink' },
  kitchen_stove: { symbol: 'stove', kind: 'ink' },
  fridge: { symbol: 'fridge', kind: 'ink' },
  sink: { symbol: 'sink', kind: 'ink' },
  washing_machine: { symbol: 'washer', kind: 'ink' },
  water_heater: { symbol: 'heater', kind: 'ink' },
  wc: { symbol: 'wc', kind: 'ink' },
  shower: { symbol: 'shower', kind: 'ink' },
  ac_unit: { symbol: 'ac', kind: 'ink' },
  electrical_board: { symbol: 'board', kind: 'ink' },
  parking: { symbol: 'park', kind: 'ink' },
}

export const SIZE = 28 // the picture's side, in its own units (the editor's 28px tile)
const COLOURS = { red: '#b3261e', green: '#1d7348', ink: '#131416' } // tokens.css

// The inner shapes of every symbol in the sprite, by id: { ext: '<path d="…"/>…', … }.
// The sprite is our own file, so a pattern is enough to read it (no XML library).
export function symbolsOf(sprite) {
  const symbols = {}
  for (const [, id, inner] of sprite.matchAll(
    /<symbol id="i-([\w-]+)"[^>]*>([\s\S]*?)<\/symbol>/g,
  )) {
    symbols[id] = inner
  }
  return symbols
}

// One icon type's picture as an SVG document, or null for a type it can't draw.
//   type:    an icon type key ('sofa', or one of your own like 'piano')
//   symbols: from symbolsOf()
//   own:     your own icon types by key, { piano: { short: 'PNO' } } (icon-type-store.js)
export function pictureSvg(type, symbols, own = {}) {
  const open = `<svg xmlns="http://www.w3.org/2000/svg" width="${SIZE}" height="${SIZE}" viewBox="0 0 ${SIZE} ${SIZE}">`
  const lines = 'fill="none" stroke-linecap="round" stroke-linejoin="round"'

  if (own[type]) {
    // letters only: the API allows 1–3 of A–Z and 0–9, so there's nothing to escape
    const short = own[type].short
    return (
      open +
      `<rect x="0.75" y="0.75" width="${SIZE - 1.5}" height="${SIZE - 1.5}" rx="3" fill="#ffffff" stroke="${COLOURS.ink}" stroke-width="1.5"/>` +
      `<text x="${SIZE / 2}" y="${SIZE / 2 + 3.5}" text-anchor="middle" font-family="Helvetica" font-size="10" font-weight="bold" fill="${COLOURS.ink}">${short}</text></svg>`
    )
  }

  const picture = PICTURES[type]
  const shapes = picture && symbols[picture.symbol]
  if (!shapes) return null
  if (picture.kind === 'ink') {
    // the 24-unit symbol with 2 units of room around it for the white halo
    return (
      open +
      `<g transform="translate(2 2)"><g ${lines} stroke="#ffffff" stroke-width="6">${shapes}</g>` +
      `<g ${lines} stroke="${COLOURS.ink}" stroke-width="1.75">${shapes}</g></g></svg>`
    )
  }
  // a 20-unit symbol centred on the coloured square
  return (
    open +
    `<rect width="${SIZE}" height="${SIZE}" rx="3" fill="${COLOURS[picture.kind]}"/>` +
    `<g transform="translate(4 4) scale(${20 / 24})"><g ${lines} stroke="#ffffff" stroke-width="${picture.bold ? 3 : 2}">${shapes}</g></g></svg>`
  )
}
