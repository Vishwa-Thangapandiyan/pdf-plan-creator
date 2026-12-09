// Builds the test plans in samples/ from their data (samples/plans/*.mjs), issue #11.
//   Text plans:  Chromium prints each page's SVG to PDF; room names stay real, selectable text.
//   Scans:       each page is screenshotted, given a paper tint and a slight blur, and only that
//                picture goes into the PDF, so there is no text to read (like a scanned page).
//   Commons:     the online plan's JPG on one page of the same shape. The JPG isn't in the repo:
//                download it from the Commons link in samples/README.md into samples/sources/.
// The 2BHK sample has its own script (make-sample-pdf.mjs), unchanged since Step 2.
//
// Run from the project root:  node samples/make-samples.mjs        (or --preview <folder> for PNGs)
import { existsSync } from 'node:fs'
import { readFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { chromium } from '@playwright/test'
import { drawPage, SHEET } from './plans/draw.mjs'
import house from './plans/house-3bhk.mjs'
import duplex from './plans/duplex-3floor.mjs'
import flat from './plans/flat-1bhk-scan.mjs'
import commons from './plans/commons-2bhk.mjs'

const here = (file) => fileURLToPath(new URL(file, import.meta.url))
// --preview <folder>: PNGs of the drawn pages, to look at before printing
const previewDir = process.argv[process.argv.indexOf('--preview') + 1]
const preview = process.argv.includes('--preview') && previewDir

const systemChromium = '/usr/bin/chromium-browser'
const browser = await chromium.launch(
  existsSync(systemChromium) ? { executablePath: systemChromium } : {},
)
const page = await browser.newPage()

// The pages of one PDF, each filling its sheet, printed at the given size.
async function printPdf(file, pages, { width, height }) {
  await page.setContent(`<!doctype html><meta charset="utf-8">
<style>
  @page { size: ${width} ${height}; margin: 0 }
  html, body { margin: 0 }
  .page { width: ${width}; height: ${height}; page-break-after: always; overflow: hidden }
  .page:last-child { page-break-after: auto }
  .page > * { display: block; width: 100%; height: 100% }
</style>
${pages.map((p) => `<div class="page">${p}</div>`).join('\n')}`)
  await page.waitForLoadState('load')
  await page.pdf({ path: here(file), width, height, printBackground: true })
  console.log(`Wrote samples/${file}`)
}

// A page as a picture: rendered at 2×, with the look of a photocopy (grey paper, soft edges).
async function scanOf(svg) {
  await page.setViewportSize({ width: SHEET.width, height: SHEET.height })
  await page.setContent(`<!doctype html><style>
  html, body { margin: 0; background: #fff }
  svg { display: block; filter: grayscale(1) contrast(1.15) blur(0.5px) sepia(0.12) brightness(0.96) }
</style>${svg}`)
  const png = await page.screenshot({ type: 'png', scale: 'device' })
  return `<img src="data:image/png;base64,${png.toString('base64')}">`
}

const A4_LANDSCAPE = { width: '297mm', height: '210mm' }

for (const plan of [house, duplex, flat]) {
  const svgs = plan.pages.map((p, i) =>
    drawPage(p, { project: plan.project, sheet: i + 1, sheets: plan.pages.length }),
  )
  if (preview) {
    for (const [i, svg] of svgs.entries()) {
      await page.setViewportSize({ width: SHEET.width, height: SHEET.height })
      await page.setContent(`<style>body{margin:0}</style>${svg}`)
      await page.screenshot({ path: `${previewDir}/${plan.id}-${i + 1}.png` })
    }
    continue
  }
  const pages = plan.scanned ? await Promise.all(svgs.map(scanOf)) : svgs
  await printPdf(plan.file, pages, A4_LANDSCAPE)
}

if (!preview) {
  // The online plan: its own picture, on a page with the picture's shape (2160 × 2576 at 300 dpi)
  const jpg = await readFile(here(`sources/${commons.source.file}`))
  const { width, height } = commons.source.pixels
  await printPdf(commons.file, [`<img src="data:image/jpeg;base64,${jpg.toString('base64')}">`], {
    width: `${width / 300}in`,
    height: `${height / 300}in`,
  })
}

await browser.close()
