import { describe, it, expect, beforeAll } from 'vitest'
import { readFileSync } from 'node:fs'
import { PDFDocument, degrees } from '@cantoo/pdf-lib'
import { getDocument } from 'pdfjs-dist/legacy/build/pdf.mjs'
import { ICON_SHARE, exportPdf, toPageSpace } from '../src/export-pdf.js'
import { PICTURES, pictureSvg, symbolsOf } from '../src/icon-pictures.js'
import { ICON_TYPES } from '../src/icon-types.js'

// The PDF with its icons (#24). Each exported PDF is read back with pdf.js, the same library the
// editor draws with, so "where is it" is answered the way a viewer would answer it.
const sprite = readFileSync(new URL('../../frontend/public/icons.svg', import.meta.url), 'utf8')
const symbols = symbolsOf(sprite)
const icon = (icon_type, x, y, page_number = 1) => ({
  icon_type,
  page_number,
  position_x: x,
  position_y: y,
})

// A blank PDF: pages of 842 × 595 points (A4 landscape), each turned by its /Rotate, and
// optionally with a crop box that doesn't start at 0, 0.
async function blankPdf(turns = [0], crop = null) {
  const doc = await PDFDocument.create()
  for (const turn of turns) {
    const page = doc.addPage([842, 595])
    page.setRotation(degrees(turn))
    if (crop) page.setCropBox(...crop)
  }
  return doc.save()
}

// Every line of text on a page as a viewer shows it: its centre in percent from the top-left,
// and whether it reads left to right, upright.
async function textOn(pdf, pageNumber = 1) {
  const task = getDocument({ data: new Uint8Array(pdf), verbosity: 0 })
  try {
    const page = await (await task.promise).getPage(pageNumber)
    const view = page.getViewport({ scale: 1 })
    const { items } = await page.getTextContent()
    return items
      .filter((item) => item.str.trim())
      .map(({ str, transform: [a, b, c, d, e, f], width }) => {
        // the run's start and end, and its direction, on the page as shown
        const [x1, y1] = view.convertToViewportPoint(e, f)
        const along = [a / Math.hypot(a, b), b / Math.hypot(a, b)]
        const [x2, y2] = view.convertToViewportPoint(e + along[0] * width, f + along[1] * width)
        const [ux, uy] = view.convertToViewportPoint(e + c, f + d) // a point "up" from the start
        return {
          text: str,
          x: (((x1 + x2) / 2 + (ux - x1) * 0.35) / view.width) * 100,
          y: (((y1 + y2) / 2 + (uy - y1) * 0.35) / view.height) * 100,
          upright: x2 > x1 && Math.abs(y2 - y1) < 0.5 && uy < y1,
          size: Math.hypot(c, d), // the letters' size, in points
        }
      })
  } finally {
    await task.destroy()
  }
}

describe('icon pictures', () => {
  it('has a picture for each of the 22, from a symbol in the sprite', () => {
    expect(Object.keys(PICTURES)).toEqual(ICON_TYPES)
    for (const type of ICON_TYPES) expect(pictureSvg(type, symbols)).toMatch(/^<svg /)
  })

  it('draws safety signs on their colour, everyday types in ink, your own as letters', () => {
    expect(pictureSvg('fire_extinguisher', symbols)).toContain('fill="#b3261e"')
    expect(pictureSvg('first_aid', symbols)).toContain('fill="#1d7348"')
    expect(pictureSvg('first_aid', symbols)).toContain('stroke-width="3"') // the bolder cross
    expect(pictureSvg('sofa', symbols)).toContain('stroke="#131416"')
    expect(pictureSvg('piano', symbols, { piano: { short: 'PNO' } })).toContain('>PNO</text>')
    expect(pictureSvg('piano', symbols)).toBeNull() // not a type it knows
  })
})

describe('toPageSpace', () => {
  const box = { x: 0, y: 0, width: 842, height: 595 }
  it('turns a point of the page as shown into the PDF’s own coordinates', () => {
    expect(toPageSpace(0, 0, box, 0)).toEqual({ x: 0, y: 595 }) // top-left shown
    expect(toPageSpace(0, 0, box, 90)).toEqual({ x: 0, y: 0 })
    expect(toPageSpace(0, 0, box, 180)).toEqual({ x: 842, y: 0 })
    expect(toPageSpace(0, 0, box, 270)).toEqual({ x: 842, y: 595 })
    expect(toPageSpace(10, 20, { ...box, x: 50, y: 30 }, 0)).toEqual({ x: 60, y: 605 })
  })
})

describe('exportPdf', () => {
  let sample
  beforeAll(() => {
    sample = readFileSync(new URL('../../samples/2bhk-sample.pdf', import.meta.url))
  })

  it('draws each icon where it was saved, and leaves the original bytes alone', async () => {
    const before = Buffer.from(sample)
    const out = await exportPdf(sample, [icon('piano', 40, 62), icon('harp', 70, 30, 2)], {
      symbols,
      own: { piano: { short: 'PNO' }, harp: { short: 'HRP' } },
    })
    expect(Buffer.from(sample).equals(before)).toBe(true)
    const pno = (await textOn(out, 1)).find((t) => t.text === 'PNO')
    expect(pno.x).toBeCloseTo(40, 0)
    expect(pno.y).toBeCloseTo(62, 0)
    expect((await textOn(out, 2)).find((t) => t.text === 'HRP')).toMatchObject({ upright: true })
    // the plan's own text is still there
    expect((await textOn(out, 1)).map((t) => t.text)).toContain('KITCHEN')
  })

  it.each([0, 90, 180, 270])(
    'on a page saved turned %i°, the icon is where it was placed, and upright',
    async (turn) => {
      const pdf = await blankPdf([turn])
      const out = await exportPdf(pdf, [icon('piano', 25, 10)], {
        symbols,
        own: { piano: { short: 'PNO' } },
      })
      const [pno] = await textOn(out)
      expect(pno.text).toBe('PNO')
      expect(pno.x).toBeCloseTo(25, 0)
      expect(pno.y).toBeCloseTo(10, 0)
      expect(pno.upright).toBe(true)
    },
  )

  it('measures from the crop box, the part a viewer shows', async () => {
    const pdf = await blankPdf([0], [100, 50, 600, 400]) // x, y, width, height
    const out = await exportPdf(pdf, [icon('piano', 50, 50)], {
      symbols,
      own: { piano: { short: 'PNO' } },
    })
    const [pno] = await textOn(out)
    expect(pno.x).toBeCloseTo(50, 0)
    expect(pno.y).toBeCloseTo(50, 0)
  })

  it('draws icons a set share of the page, so a bigger sheet gets bigger icons', async () => {
    const own = { symbols, own: { piano: { short: 'PNO' } } }
    const a4 = await textOn(await exportPdf(await blankPdf([0]), [icon('piano', 50, 50)], own))
    const doc = await PDFDocument.create()
    doc.addPage([1684, 1190]) // A2, twice as wide
    const a2 = await textOn(await exportPdf(await doc.save(), [icon('piano', 50, 50)], own))
    // the letters are 10/28 of the icon, and the icon is 3% of the longer side
    expect(a4[0].size).toBeCloseTo((10 / 28) * 842 * ICON_SHARE, 1)
    expect(a2[0].size).toBeCloseTo(a4[0].size * 2, 1)
  })

  it('leaves out an icon on a page the PDF doesn’t have, or of a type it can’t draw', async () => {
    const pdf = await blankPdf([0])
    const out = await exportPdf(pdf, [icon('sofa', 50, 50, 3), icon('lamp', 50, 50)], { symbols })
    expect((await PDFDocument.load(out)).getPageCount()).toBe(1)
    expect(await textOn(out)).toEqual([])
  })
})
