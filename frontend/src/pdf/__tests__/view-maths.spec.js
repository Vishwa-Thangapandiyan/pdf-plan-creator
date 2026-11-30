import { describe, it, expect } from 'vitest'
import { fitWidth, clampZoom, stepZoom, wheelZoom, scrollToKeep } from '../view-maths'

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
