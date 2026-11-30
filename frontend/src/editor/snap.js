// Alignment guides (DESIGN.md §2): while an icon is dragged near another icon's line across or
// down, it snaps onto that line and a guide shows it, so a row of extinguishers can be lined up
// by eye. Everything here is in screen pixels on the drawn page; holding Ctrl/⌘ turns it off.

export const SNAP_DISTANCE = 6 // CSS pixels: close enough to snap

/**
 * Where a dragged icon at `pos` lands, given the other icons' centres on the page (`others`,
 * in pixels). Each axis snaps on its own, to the nearest line within SNAP_DISTANCE.
 * Returns { x, y, guideX, guideY }: the guides are the lines snapped to, or null.
 */
export function snap(pos, others, distance = SNAP_DISTANCE) {
  const nearest = (value, axis) => {
    let best = null
    for (const other of others) {
      const gap = Math.abs(other[axis] - value)
      if (gap <= distance && (best === null || gap < Math.abs(best - value))) best = other[axis]
    }
    return best
  }
  const guideX = nearest(pos.x, 'x')
  const guideY = nearest(pos.y, 'y')
  return { x: guideX ?? pos.x, y: guideY ?? pos.y, guideX, guideY }
}
