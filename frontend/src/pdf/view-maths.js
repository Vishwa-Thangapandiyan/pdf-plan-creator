// The arithmetic behind zoom, kept apart from the screen so it can be tested on its own.

export const ZOOM_MIN = 25
export const ZOOM_MAX = 400
export const ZOOM_STEPS = [25, 50, 75, 100, 125, 150, 200, 300, 400]

/**
 * The page width, in CSS pixels, at which the whole page fits the space available (zoom 100%).
 * A wide page is limited by the width, a tall one by the height.
 */
export function fitWidth({ spaceWidth, spaceHeight, pageWidth, pageHeight }) {
  const byWidth = spaceWidth
  const byHeight = spaceHeight * (pageWidth / pageHeight)
  return Math.max(80, Math.floor(Math.min(byWidth, byHeight)))
}

/** A zoom level rounded to a whole percent and kept within 25–400%. */
export function clampZoom(zoom) {
  return Math.min(ZOOM_MAX, Math.max(ZOOM_MIN, Math.round(zoom)))
}

/** The next button step above (+1) or below (−1) the current zoom, which may be between steps. */
export function stepZoom(zoom, direction) {
  if (direction > 0) return ZOOM_STEPS.find((step) => step > zoom) ?? ZOOM_MAX
  return ZOOM_STEPS.findLast((step) => step < zoom) ?? ZOOM_MIN
}

/**
 * Two-finger pinch on a phone: the zoom when the fingers touched down, scaled by how far apart
 * they are now compared with then. Fingers twice as far apart double the zoom.
 */
export function pinchZoom(startZoom, startSpread, spread) {
  if (!(startSpread > 0) || !(spread > 0)) return clampZoom(startZoom)
  return clampZoom((startZoom * spread) / startSpread)
}

/** Ctrl+scroll: each wheel notch scales by the same ratio, so zooming feels even at any level. */
export function wheelZoom(zoom, deltaY) {
  return clampZoom(zoom * Math.exp(-deltaY * 0.0015))
}

/**
 * How far to scroll after a zoom so the point that was under `anchor` (the pointer, or the
 * centre of the view) is still under it. `before` and `after` are the page's on-screen boxes
 * ({ left, top, width, height }) before and after the zoom; the answer is added to the scroll.
 */
export function scrollToKeep(anchor, before, after) {
  const fx = (anchor.x - before.left) / before.width
  const fy = (anchor.y - before.top) / before.height
  return {
    left: after.left + fx * after.width - anchor.x,
    top: after.top + fy * after.height - anchor.y,
  }
}

// ---- the coordinate rule ----
// An icon's position is its centre, as a percentage (0–100) of the page's width and height as
// displayed, from the top-left. Only the drawing turns it into pixels, so zoom and window size
// never change what is stored.

/** Where an icon at { x, y } (percent) sits on a page drawn `width` × `height` CSS pixels. */
export function toPixels({ x, y }, { width, height }) {
  return { x: (x / 100) * width, y: (y / 100) * height }
}

/**
 * The stored position for a point on the drawn page: percent, kept on the page (0–100) and
 * rounded to 4 decimals, the precision the database keeps (NUMERIC(7,4)).
 */
export function toPercent({ x, y }, { width, height }) {
  return { x: keepOnPage((x / width) * 100), y: keepOnPage((y / height) * 100) }
}

/**
 * How far to slide the rulers so they stay in view: the across ruler down (it sits `above` px over
 * the page), the down ruler right (it sits `beside` px left of it), both from the page's outer
 * edge (editor.css's 25px and 33px, less the page's 1px border). Zero while the page's edge is in
 * view; never past the far edge of the page, so a ruler never leaves the page it measures.
 * `view` and `page` are screen rectangles (getBoundingClientRect).
 */
export function rulerPin(view, page, { above = 24, beside = 32 } = {}) {
  const slide = (gap, limit) => Math.round(Math.min(limit, Math.max(0, gap)))
  return {
    down: slide(view.top - (page.top - above), page.height),
    across: slide(view.left - (page.left - beside), page.width),
  }
}

/** A percentage kept on the page (0–100) and rounded to the stored 4 decimals. */
export function keepOnPage(percent) {
  return Math.round(Math.min(100, Math.max(0, percent)) * 10_000) / 10_000
}
