import { getDocument } from 'pdfjs-dist/legacy/build/pdf.mjs'
import { HttpError } from '../http-error.js'

// What the agent is told about one page of a plan (ADR 0002): the page as a picture, and the
// text printed on it with where each piece sits. Positions follow the coordinate rule: the
// centre of the text, in percent (0–100) of the page as displayed (after any /Rotate), from the
// top-left. So "KITCHEN at 63.6, 58.1" is exactly where an icon for the kitchen would go.
//
//   const { image, labels } = await readPage(pdfBytes, 1)
//   // image:  'data:image/png;base64,…' (about 1024px wide)
//   // labels: [{ text: 'KITCHEN', x: 63.6, y: 58.1 }, …]; empty for a scanned page
//
// Every line of text with at least two letters is a label: room names, but also title-block
// words like "GROUND FLOOR PLAN". Sizes ("3300 × 3500") and scale marks ("4 m") are left out.

const IMAGE_WIDTH = 1024 // wide enough to read the plan, small enough to send quickly

export async function readPage(pdfBytes, pageNumber, { imageWidth = IMAGE_WIDTH } = {}) {
  return withPage(pdfBytes, pageNumber, async (page, pdf) => {
    const viewport = page.getViewport({ scale: 1 }) // the page as displayed, rotation included
    const labels = labelsOn(await page.getTextContent(), viewport)
    const image = await pictureOf(page, pdf, imageWidth / viewport.width)
    return { image, labels }
  })
}

// Only the labels, without drawing the page: what the editor's Agent tab lists before anything
// is asked (GET /api/plans/:id/pages/:page/labels).
export async function readLabels(pdfBytes, pageNumber) {
  return withPage(pdfBytes, pageNumber, async (page) =>
    labelsOn(await page.getTextContent(), page.getViewport({ scale: 1 })),
  )
}

// The labels of every page, opening the PDF once: what the agent is told about the pages it
// isn't looking at. labelsOfEach[0] is page 1.
export async function readAllLabels(pdfBytes) {
  const task = getDocument({ data: new Uint8Array(pdfBytes), verbosity: 0 })
  try {
    const pdf = await task.promise
    const labelsOfEach = []
    for (let number = 1; number <= pdf.numPages; number++) {
      const page = await pdf.getPage(number)
      labelsOfEach.push(labelsOn(await page.getTextContent(), page.getViewport({ scale: 1 })))
    }
    return labelsOfEach
  } finally {
    await task.destroy()
  }
}

// Opens the PDF, checks the page number, and hands `use` the page; closes the PDF afterwards.
async function withPage(pdfBytes, pageNumber, use) {
  // PDF.js takes over the bytes it's given, so hand it a copy and keep the original intact.
  const task = getDocument({ data: new Uint8Array(pdfBytes), verbosity: 0 })
  try {
    const pdf = await task.promise
    if (!Number.isInteger(pageNumber) || pageNumber < 1 || pageNumber > pdf.numPages) {
      const pages = pdf.numPages === 1 ? '1 page' : `${pdf.numPages} pages`
      throw new HttpError(400, `There’s no page ${pageNumber}: this plan has ${pages}.`)
    }
    return await use(await pdf.getPage(pageNumber), pdf)
  } finally {
    await task.destroy()
  }
}

// Draws the page onto a canvas and returns it as a PNG data URL, the form models accept.
async function pictureOf(page, pdf, scale) {
  const viewport = page.getViewport({ scale })
  const { canvas } = pdf.canvasFactory.create(Math.ceil(viewport.width), Math.ceil(viewport.height))
  await page.render({ canvas, viewport }).promise
  return `data:image/png;base64,${canvas.toBuffer('image/png').toString('base64')}`
}

// PDF.js gives text as runs, each with a transform: [a, b, c, d, e, f] places the run's
// baseline start at (e, f) in the PDF's own coordinates, (a, b) points along the text and
// (c, d) points up it, both as long as the font size. Runs that continue a line are joined.
function labelsOn({ items }, viewport) {
  const lines = []
  for (const item of items) {
    const [a, b, c, d, e, f] = item.transform
    const size = Math.hypot(c, d)
    if (!item.str.trim() || size === 0) continue
    const along = [a / Math.hypot(a, b), b / Math.hypot(a, b)]
    const run = { text: item.str, start: [e, f], along, up: [c / size, d / size], size }
    run.end = [e + along[0] * item.width, f + along[1] * item.width]
    const last = lines.at(-1)
    if (last && continuesLine(last, run)) {
      const gap = distance(last.end, run.start)
      last.text += gap > run.size * 0.15 && !last.text.endsWith(' ') ? ` ${run.text}` : run.text
      last.end = run.end
    } else {
      lines.push(run)
    }
  }
  return lines
    .map((line) => ({ text: line.text.replace(/\s+/g, ' ').trim(), at: centreOf(line, viewport) }))
    .filter((line) => (line.text.match(/\p{L}/gu) ?? []).length >= 2)
    .map(({ text, at }) => ({ text, x: at[0], y: at[1] }))
}

// Same direction, same baseline, and starting close to where the line ended.
function continuesLine(line, run) {
  const sameDirection = Math.abs(line.along[0] * run.along[0] + line.along[1] * run.along[1]) > 0.99
  const offBaseline = Math.abs(
    (run.start[0] - line.end[0]) * line.up[0] + (run.start[1] - line.end[1]) * line.up[1],
  )
  return sameDirection && offBaseline < line.size * 0.3 && distance(line.end, run.start) < line.size
}

// The middle of the line: halfway along it, and about a third of the font size above the
// baseline (the middle of capital letters). Then into the displayed page, in percent.
function centreOf(line, viewport) {
  const lift = line.size * 0.35
  const x = (line.start[0] + line.end[0]) / 2 + line.up[0] * lift
  const y = (line.start[1] + line.end[1]) / 2 + line.up[1] * lift
  const [px, py] = viewport.convertToViewportPoint(x, y)
  return [percent(px / viewport.width), percent(py / viewport.height)]
}

const percent = (ratio) => Math.round(Math.min(Math.max(ratio, 0), 1) * 100 * 10) / 10
const distance = ([x1, y1], [x2, y2]) => Math.hypot(x2 - x1, y2 - y1)
