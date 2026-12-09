import {
  PDFDocument,
  StandardFonts,
  concatTransformationMatrix,
  popGraphicsState,
  pushGraphicsState,
} from '@cantoo/pdf-lib'
import { pictureSvg } from './icon-pictures.js'

// The plan as a PDF with its icons drawn on (#24): a new copy, made in memory each time it's
// asked for. The stored PDF is only read, never changed. Uses pdf-lib (the maintained fork,
// @cantoo/pdf-lib), which edits a PDF's pages; pdf.js, which the rest of the app uses, only reads.

// How big an icon is drawn: a share of the page's longer side. 3% is about the size the editor
// shows on a laptop (28px on a page about 900px across), so the PDF looks like the screen.
export const ICON_SHARE = 0.03

// Where a point of the page *as shown* is in the PDF's own coordinates.
// Icon positions are measured on the page as displayed, after its /Rotate (AGENTS.md, the
// coordinate rule), from the top-left, in points: u across, v down. A PDF draws in its own
// unturned coordinates, from the bottom-left of its crop box, with y going up. `turn` is the
// page's /Rotate, the clockwise turn a viewer gives it: 0, 90, 180 or 270.
export function toPageSpace(u, v, box, turn) {
  const { x, y, width, height } = box
  if (turn === 90) return { x: x + v, y: y + u }
  if (turn === 180) return { x: x + width - u, y: y + v }
  if (turn === 270) return { x: x + width - v, y: y + height - u }
  return { x: x + u, y: y + height - v }
}

// The PDF bytes of `original` with `icons` drawn on it.
//   icons:   the plan's saved icons, [{ page_number, icon_type, position_x, position_y }]
//   symbols: the sprite's shapes (icon-pictures.js symbolsOf)
//   own:     your own icon types by key, { piano: { short: 'PNO' } }
// An icon on a page the PDF doesn't have, or of a type with no picture, is left out.
export async function exportPdf(original, icons, { symbols, own = {} }) {
  const doc = await PDFDocument.load(original, { updateMetadata: false })
  const bold = await doc.embedFont(StandardFonts.HelveticaBold) // your own types' letters
  const pages = doc.getPages()

  for (const icon of icons) {
    const page = pages[icon.page_number - 1]
    const svg = pictureSvg(icon.icon_type, symbols, own)
    if (!page || !svg) continue

    const box = page.getCropBox() // the part of the page a viewer shows
    const turn = (((page.getRotation().angle ?? 0) % 360) + 360) % 360
    const sideways = turn === 90 || turn === 270
    const shown = sideways
      ? { width: box.height, height: box.width }
      : { width: box.width, height: box.height }
    const centre = toPageSpace(
      (icon.position_x / 100) * shown.width,
      (icon.position_y / 100) * shown.height,
      box,
      turn,
    )
    const side = Math.max(shown.width, shown.height) * ICON_SHARE

    // Move the drawing's origin to the icon's centre and turn it back by the page's /Rotate,
    // so the icon stands upright when the viewer turns the page. q … Q keeps this to the icon.
    const angle = (turn * Math.PI) / 180
    const [cos, sin] = [Math.cos(angle), Math.sin(angle)]
    page.pushOperators(
      pushGraphicsState(),
      concatTransformationMatrix(cos, sin, -sin, cos, centre.x, centre.y),
    )
    // drawSvg places the picture's top-left corner at x, y
    page.drawSvg(svg, {
      x: -side / 2,
      y: side / 2,
      width: side,
      height: side,
      fonts: { Helvetica_bold: bold, Helvetica: bold },
    })
    page.pushOperators(popGraphicsState())
  }
  return doc.save()
}
