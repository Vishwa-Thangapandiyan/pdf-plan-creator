import { describe, it, expect } from 'vitest'
import { readFileSync } from 'node:fs'
import { readLabels, readPage } from '../src/pages/read-page.js'
import { pdfBytes } from './helpers/fixtures.js'

const sample = readFileSync(new URL('../../samples/2bhk-sample.pdf', import.meta.url))

// A one-page PDF with text drawn at known places, in Helvetica at 20pt. Each entry of `runs` is
// [text, x, y] in the PDF's own coordinates (from the bottom-left). PDF.js rebuilds the missing
// cross-reference table itself, as it does for many real-world files.
function pdfWithText(runs, { width = 600, height = 400, rotate = 0 } = {}) {
  const content = runs.map(([text, x, y]) => `BT /F1 20 Tf ${x} ${y} Td (${text}) Tj ET`).join('\n')
  return Buffer.from(
    '%PDF-1.7\n' +
      '1 0 obj << /Type /Catalog /Pages 2 0 R >> endobj\n' +
      '2 0 obj << /Type /Pages /Kids [3 0 R] /Count 1 >> endobj\n' +
      `3 0 obj << /Type /Page /Parent 2 0 R /MediaBox [0 0 ${width} ${height}] /Rotate ${rotate}` +
      ' /Resources << /Font << /F1 5 0 R >> >> /Contents 4 0 R >> endobj\n' +
      `4 0 obj << /Length ${content.length} >> stream\n${content}\nendstream endobj\n` +
      '5 0 obj << /Type /Font /Subtype /Type1 /BaseFont /Helvetica >> endobj\n' +
      'trailer << /Root 1 0 R >>\n%%EOF\n',
  )
}

// "KITCHEN" in Helvetica at 20pt is 87.8pt wide (the letter widths from the font's metrics).
const KITCHEN_WIDTH = 87.8

describe('readPage', () => {
  it('reads the room labels of the sample plan, where they are printed, in percent', async () => {
    const { labels } = await readPage(sample, 1)
    const at = (text) => labels.find((label) => label.text === text)
    // The same places pdftotext reports for this file (docs/adr/0003, the model test).
    expect(at('KITCHEN')).toEqual({ text: 'KITCHEN', x: expect.closeTo(63.6, 0), y: 58.1 })
    expect(at('BEDROOM 1')).toEqual({ text: 'BEDROOM 1', x: 17.2, y: 26.1 })
    expect(at('LIVING / DINING')).toMatchObject({ x: expect.closeTo(39.3, 0), y: 60.8 })
    expect(labels.map((label) => label.text)).toEqual(
      expect.arrayContaining(['TOILET', 'POOJA', 'UTILITY', 'BALCONY', 'CAR PARKING']),
    )
  })

  it('leaves out sizes and scale marks, which have fewer than two letters', async () => {
    const { labels } = await readPage(sample, 1)
    const texts = labels.map((label) => label.text)
    expect(texts).not.toContain('3300 × 3500')
    expect(texts).not.toContain('4 m')
    expect(texts).not.toContain('N')
  })

  it('reads the page asked for', async () => {
    const { labels } = await readPage(sample, 2)
    expect(labels.map((label) => label.text)).toContain('FIRST FLOOR PLAN')
  })

  it('draws the page as a PNG about 1024 pixels wide', async () => {
    const { image } = await readPage(sample, 1)
    expect(image).toMatch(/^data:image\/png;base64,/)
    const png = Buffer.from(image.split(',')[1], 'base64')
    expect(png.subarray(1, 4).toString()).toBe('PNG')
    expect(png.readUInt32BE(16)).toBe(1024) // the width, from the PNG's header
  })

  it('joins words printed separately on one line, and keeps separate lines apart', async () => {
    const pdf = pdfWithText([
      ['LIVING', 100, 300],
      ['ROOM', 180, 300],
      ['STORE', 100, 100],
    ])
    const { labels } = await readPage(pdf, 1)
    expect(labels.map((label) => label.text)).toEqual(['LIVING ROOM', 'STORE'])
  })

  it('measures a rotated page as displayed', async () => {
    // Unrotated, 600 × 400 with KITCHEN near the bottom-left. Turned 90° clockwise it shows as
    // 400 × 600: the bottom edge becomes the left, so x comes from the height and y from the width.
    const runs = [['KITCHEN', 100, 50]]
    const flat = (await readPage(pdfWithText(runs), 1)).labels[0]
    const turned = (await readPage(pdfWithText(runs, { rotate: 90 }), 1)).labels[0]

    const middleX = 100 + KITCHEN_WIDTH / 2
    const middleY = 50 + 20 * 0.35
    expect(flat.x).toBeCloseTo((middleX / 600) * 100, 0)
    expect(flat.y).toBeCloseTo(((400 - middleY) / 400) * 100, 0)
    expect(turned.x).toBeCloseTo((middleY / 400) * 100, 0)
    expect(turned.y).toBeCloseTo((middleX / 600) * 100, 0)
  })

  it('gives no labels for a page without text, like a scan', async () => {
    const { labels, image } = await readPage(pdfBytes(), 1)
    expect(labels).toEqual([])
    expect(image).toMatch(/^data:image\/png;base64,/)
  })

  it.each([0, 3, 1.5])('refuses page %s with a sentence naming the page count', async (page) => {
    await expect(readPage(sample, page)).rejects.toMatchObject({
      status: 400,
      message: `There’s no page ${page}: this plan has 2 pages.`,
    })
  })

  it('reads the same labels without drawing the page, for the Agent tab', async () => {
    expect(await readLabels(sample, 1)).toEqual((await readPage(sample, 1)).labels)
    await expect(readLabels(sample, 3)).rejects.toMatchObject({ status: 400 })
  })

  it('leaves the bytes it was given as they were', async () => {
    const copy = Buffer.from(sample)
    await readPage(copy, 1)
    expect(copy.equals(sample)).toBe(true)
  })
})
