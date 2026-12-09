// Draws a floor plan page from data, in the style of the 2BHK sample (IS 962 conventions:
// thick outer walls, door leaves with their swing, windows as thin double lines, a title block).
//
// A plan is data (house-3bhk.mjs and the others): each room is a rectangle in drawing units,
// on an A4 landscape sheet of 840 × 594 units. The same rectangles give the agent eval its
// answer boxes (index.mjs), so the drawing and the test can't disagree about where a room is.

export const SHEET = { width: 840, height: 594 }
const UNITS_PER_METRE = 48 // so 4.4 m is 211 units; the scale bar shows it

// A room's size as printed under its name, in millimetres, to the nearest 100: "4400 × 3500"
const mm = (units) => Math.round(((units / UNITS_PER_METRE) * 1000) / 100) * 100
const size = ({ w, h }) => `${mm(w)} × ${mm(h)}`

// A door: a gap in the wall, the leaf, and the quarter circle it swings through.
// `at` is the hinge, `along` the wall's direction ('x' or 'y'), `swing` +1 or -1 (which side).
// Without `swing` it's an opening: a gap with no door in it.
function door({ at: [x, y], along, len, swing }) {
  if (!swing) {
    const gap = along === 'x' ? `M${x} ${y} H${x + len}` : `M${x} ${y} V${y + len}`
    return `<path d="${gap}" stroke="#fff" stroke-width="7"/>`
  }
  if (along === 'x') {
    const leafY = y + swing * len
    const sweep = swing < 0 ? 1 : 0
    return (
      `<path d="M${x} ${y} H${x + len}" stroke="#fff" stroke-width="7"/>` +
      `<path d="M${x} ${y} V${leafY} A${len} ${len} 0 0 ${sweep} ${x + len} ${y}" stroke="#1a1a1a" stroke-width="1" fill="none"/>`
    )
  }
  const leafX = x + swing * len
  const sweep = swing > 0 ? 1 : 0
  return (
    `<path d="M${x} ${y} V${y + len}" stroke="#fff" stroke-width="7"/>` +
    `<path d="M${x} ${y} H${leafX} A${len} ${len} 0 0 ${sweep} ${x} ${y + len}" stroke="#1a1a1a" stroke-width="1" fill="none"/>`
  )
}

// A window: a white box across the wall with a line through it.
function window_({ at: [x, y], along, len }) {
  const [w, h, line] =
    along === 'x' ? [len, 10, `M${x} ${y} H${x + len}`] : [10, len, `M${x} ${y} V${y + len}`]
  const [rx, ry] = along === 'x' ? [x, y - 5] : [x - 5, y]
  return (
    `<rect x="${rx}" y="${ry}" width="${w}" height="${h}" fill="#fff" stroke="#1a1a1a" stroke-width="1"/>` +
    `<path d="${line}" stroke="#1a1a1a" stroke-width="0.8"/>`
  )
}

// A room's name (and size, unless it's an outdoor space) at its centre, or at `label` if set.
function roomText(room) {
  const [x, y] = room.label ?? [room.x + room.w / 2, room.y + room.h / 2]
  const small = room.w * room.h < 16000
  return (
    `<text x="${x}" y="${y}" font-size="${small ? 11 : 13}" font-weight="700" letter-spacing="0.5">${room.name}</text>` +
    (room.open
      ? ''
      : `<text x="${x}" y="${y + 14}" font-size="9.5" font-weight="400" fill="#444">${size(room)}</text>`)
  )
}

// The north point, scale bar and title block: the same furniture as the 2BHK sample.
function furniture({ project, drawing, sheet, sheets }) {
  const m = UNITS_PER_METRE
  return `
  <g transform="translate(730 110)" stroke="#111" fill="none" stroke-width="1.2">
    <circle r="26"/>
    <path d="M0 -20 L9 14 L0 6 L-9 14 Z" fill="#111"/>
    <text x="0" y="-32" text-anchor="middle" font-size="13" font-weight="700" fill="#111" stroke="none">N</text>
  </g>
  <g transform="translate(660 300)" font-size="9" fill="#111">
    <rect x="0" y="0" width="${m}" height="6" fill="#111"/>
    <rect x="${m}" y="0" width="${m}" height="6" fill="#fff" stroke="#111" stroke-width="0.8"/>
    <text x="0" y="20">0</text><text x="${m - 3}" y="20">1</text><text x="${2 * m - 3}" y="20">2 m</text>
  </g>
  <g transform="translate(650 380)" fill="#111">
    <rect x="0" y="0" width="160" height="180" fill="none" stroke="#111" stroke-width="1.2"/>
    <path d="M0 40 H160 M0 80 H160 M0 120 H160 M80 120 V180 M0 150 H160" stroke="#111" stroke-width="0.8"/>
    <text x="10" y="18" font-size="8" fill="#555">DRAWING</text>
    <text x="10" y="32" font-size="11" font-weight="700">${drawing}</text>
    <text x="10" y="58" font-size="8" fill="#555">PROJECT</text>
    <text x="10" y="72" font-size="11" font-weight="700">${project}</text>
    <text x="10" y="98" font-size="8" fill="#555">NOTE</text>
    <text x="10" y="112" font-size="9">ALL DIMENSIONS IN MM</text>
    <text x="10" y="136" font-size="8" fill="#555">SCALE</text>
    <text x="10" y="146" font-size="10" font-weight="700">1:100</text>
    <text x="90" y="136" font-size="8" fill="#555">SHEET</text>
    <text x="90" y="146" font-size="10" font-weight="700">${sheet} OF ${sheets}</text>
    <text x="10" y="168" font-size="8" fill="#555">IS 962 CONVENTIONS</text>
  </g>`
}

// One page of a plan as an SVG string.
//   page: { drawing, rooms, outer, open, doors, windows, entrance }
//   outer: the outer walls as a path; open: dashed edges (a car porch's open sides)
//   entrance: [x, y] of the main entrance's arrow, under its door
export function drawPage(page, { project, sheet, sheets }) {
  const { rooms, outer, open = '', doors = [], windows = [], entrance } = page
  const inner = rooms
    .filter((room) => !room.open)
    .map(({ x, y, w, h }) => `<rect x="${x}" y="${y}" width="${w}" height="${h}"/>`)
    .join('')
  const outdoor = rooms
    .filter((room) => room.open)
    .map(({ x, y, w, h }) => `<rect x="${x}" y="${y}" width="${w}" height="${h}"/>`)
    .join('')
  // a staircase's treads: a line every 13 units across it
  const treads = rooms
    .filter((room) => room.stairs)
    .flatMap(({ x, y, w, h }) =>
      Array.from(
        { length: Math.floor(h / 13) - 1 },
        (_, i) => `M${x} ${y + 13 * (i + 1)} H${x + w}`,
      ),
    )
    .join(' ')
  const arrow = entrance
    ? `<text x="${entrance[0]}" y="${entrance[1] + 26}" font-size="10" font-weight="700" letter-spacing="0.6">MAIN ENTRANCE</text>` +
      `<path d="M${entrance[0]} ${entrance[1] + 14} V${entrance[1] - 2} M${entrance[0] - 6} ${entrance[1] + 4} L${entrance[0]} ${entrance[1] - 4} L${entrance[0] + 6} ${entrance[1] + 4}" stroke="#111" stroke-width="1.4" fill="none"/>`
    : ''
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${SHEET.width} ${SHEET.height}" width="${SHEET.width}" height="${SHEET.height}" font-family="Arial, Helvetica, sans-serif">
  <rect x="0" y="0" width="${SHEET.width}" height="${SHEET.height}" fill="#fff"/>
  <rect x="12" y="12" width="816" height="570" fill="none" stroke="#222" stroke-width="1"/>
  <g stroke="#1a1a1a" stroke-width="1.5" stroke-dasharray="8 5" fill="none">${outdoor}<path d="${open}"/></g>
  <path d="${treads}" stroke="#777" stroke-width="0.8"/>
  <g stroke="#1a1a1a" stroke-width="3.5" fill="none">${inner}</g>
  <path d="${outer}" stroke="#1a1a1a" stroke-width="6" stroke-linecap="square" fill="none"/>
  ${doors.map(door).join('\n  ')}
  ${windows.map(window_).join('\n  ')}
  <g fill="#111" text-anchor="middle">${rooms.map(roomText).join('')}${arrow}</g>
  ${furniture({ project, drawing: page.drawing, sheet, sheets })}
</svg>`
}

// A rectangle in drawing units as a box in percent of the page: [left, top, right, bottom].
// The same unit the agent's x and y use, so a placement passes when it falls inside.
export function percentBox({ x, y, w, h }) {
  const round = (n) => Math.round(n * 10) / 10
  return [
    round((x / SHEET.width) * 100),
    round((y / SHEET.height) * 100),
    round(((x + w) / SHEET.width) * 100),
    round(((y + h) / SHEET.height) * 100),
  ]
}
