import { describe, it, expect } from 'vitest'
import {
  fitWidth,
  clampZoom,
  stepZoom,
  wheelZoom,
  pinchZoom,
  scrollToKeep,
  toPixels,
  toPercent,
  rulerPin,
} from '../view-maths'

describe('fitWidth', () => {
  it('a wide (landscape A4) page in a wide space is limited by the width', () => {
    expect(fitWidth({ spaceWidth: 800, spaceHeight: 700, pageWidth: 842, pageHeight: 595 })).toBe(
      800,
    )
  })

  it('a tall (portrait A4) page is limited by the height', () => {
    // 600 high × (595/842) = 423.99… → 423
    expect(fitWidth({ spaceWidth: 800, spaceHeight: 600, pageWidth: 595, pageHeight: 842 })).toBe(
      423,
    )
  })

  it('never shrinks the page below 80px, even in a tiny space', () => {
    expect(fitWidth({ spaceWidth: 10, spaceHeight: 10, pageWidth: 842, pageHeight: 595 })).toBe(80)
  })
})

describe('zoom levels', () => {
  it('rounds and keeps zoom within 25–400%', () => {
    expect(clampZoom(137.6)).toBe(138)
    expect(clampZoom(5)).toBe(25)
    expect(clampZoom(900)).toBe(400)
  })

  it('the buttons step to the next level, also from between levels', () => {
    expect(stepZoom(100, 1)).toBe(125)
    expect(stepZoom(100, -1)).toBe(75)
    expect(stepZoom(137, 1)).toBe(150)
    expect(stepZoom(137, -1)).toBe(125)
    expect(stepZoom(400, 1)).toBe(400)
    expect(stepZoom(25, -1)).toBe(25)
  })

  it('scrolling up zooms in, down zooms out, by the same ratio at any level', () => {
    expect(wheelZoom(100, -100)).toBe(116)
    expect(wheelZoom(100, 100)).toBe(86)
    expect(wheelZoom(200, -100)).toBe(232)
  })

  it('a pinch scales the starting zoom by how far the fingers have spread', () => {
    expect(pinchZoom(100, 100, 200)).toBe(200) // twice as far apart: twice the zoom
    expect(pinchZoom(300, 200, 100)).toBe(150) // half as far: half
    expect(pinchZoom(300, 100, 100)).toBe(300) // fingers still: no change
  })

  it('a pinch stays within 25–400%, and two fingers on one spot change nothing', () => {
    expect(pinchZoom(300, 50, 500)).toBe(400)
    expect(pinchZoom(100, 500, 10)).toBe(25)
    expect(pinchZoom(150, 0, 80)).toBe(150)
  })
})

describe('scrollToKeep', () => {
  it('keeps the point under the pointer in place when the page doubles in size', () => {
    // pointer at x=300 is 200px into a 400px-wide page that starts at x=100: the middle of the page
    const before = { left: 100, top: 50, width: 400, height: 300 }
    const after = { left: 100, top: 50, width: 800, height: 600 } // drawn larger, not yet scrolled
    const scroll = scrollToKeep({ x: 300, y: 200 }, before, after)
    // the middle is now at x=500, so scroll 200px right; y: 50 + 0.5×600 = 350, so 150px down
    expect(scroll).toEqual({ left: 200, top: 150 })
  })

  it('needs no scroll when nothing changed', () => {
    const box = { left: 10, top: 10, width: 400, height: 300 }
    expect(scrollToKeep({ x: 50, y: 60 }, box, box)).toEqual({ left: 0, top: 0 })
  })
})

describe('the coordinate rule', () => {
  const page = { width: 800, height: 600 }

  it('turns percent of the page into pixels on the drawn page', () => {
    expect(toPixels({ x: 35, y: 45 }, page)).toEqual({ x: 280, y: 270 })
    expect(toPixels({ x: 0, y: 100 }, page)).toEqual({ x: 0, y: 600 })
  })

  it('puts an icon on the same spot of the plan at any zoom', () => {
    const icon = { x: 35.1234, y: 45 }
    const small = toPixels(icon, page)
    const zoomed = toPixels(icon, { width: 2400, height: 1800 }) // 300%
    expect(zoomed.x / 2400).toBeCloseTo(small.x / 800, 10)
    expect(zoomed.y / 1800).toBeCloseTo(small.y / 600, 10)
  })

  it('measures a rotated page as displayed: across is across the screen', () => {
    // an A4 page stored landscape with /Rotate 90 is displayed portrait, 595 × 842
    expect(toPixels({ x: 50, y: 25 }, { width: 595, height: 842 })).toEqual({ x: 297.5, y: 210.5 })
  })

  it('turns a point on the drawn page back into percent, to 4 decimals', () => {
    expect(toPercent({ x: 280, y: 270 }, page)).toEqual({ x: 35, y: 45 })
    expect(toPercent({ x: 100, y: 100 }, { width: 300, height: 700 })).toEqual({
      x: 33.3333,
      y: 14.2857,
    })
  })

  it('keeps a point dropped past the edge on the page', () => {
    expect(toPercent({ x: -20, y: 650 }, page)).toEqual({ x: 0, y: 100 })
  })

  it('goes there and back without drift', () => {
    const icon = { x: 12.3456, y: 98.7654 }
    expect(
      toPercent(toPixels(icon, { width: 1234, height: 873 }), { width: 1234, height: 873 }),
    ).toEqual(icon)
  })
})

describe('rulerPin', () => {
  const view = { top: 100, left: 200 } // the plan area's top-left corner on screen

  it('leaves the rulers where they are while the page’s top and left edges are in view', () => {
    const page = { top: 140, left: 260, width: 800, height: 560 }
    expect(rulerPin(view, page)).toEqual({ down: 0, across: 0 })
  })

  it('scrolled down and right, slides each ruler back to the edge of the plan area', () => {
    // the page's top is 300px above the view, so its ruler (24px above the page) slides 324px down
    const page = { top: -200, left: 100, width: 2400, height: 1700 }
    expect(rulerPin(view, page)).toEqual({ down: 324, across: 132 })
  })

  it('never slides a ruler past the far edge of its page', () => {
    const page = { top: -5000, left: -5000, width: 800, height: 560 }
    expect(rulerPin(view, page)).toEqual({ down: 560, across: 800 })
  })
})
