// Builds samples/2bhk-sample.pdf from the two drawings the design prototypes use
// (docs/design/prototypes/shared/plans/plan-2bhk.svg and plan-2bhk-p2.svg).
// Chromium prints the SVGs to PDF and keeps their room labels as real, selectable text,
// which is what the agent reads in Step 5 (docs/adr/0002-room-labels-from-pdf-text.md).
//
// Run from the project root:  node samples/make-sample-pdf.mjs
import { existsSync } from 'node:fs'
import { readFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { chromium } from '@playwright/test'

const drawings = new URL('../docs/design/prototypes/shared/plans/', import.meta.url)
const pages = await Promise.all(
  ['plan-2bhk.svg', 'plan-2bhk-p2.svg'].map((f) => readFile(new URL(f, drawings), 'utf8')),
)

// One A4 landscape page per drawing (the drawings are 840 × 594, the same shape as A4).
const html = `<!doctype html><meta charset="utf-8"><title>2BHK Residence</title>
<style>
  @page { size: 297mm 210mm; margin: 0 }
  html, body { margin: 0 }
  .page { width: 297mm; height: 210mm; page-break-after: always; overflow: hidden }
  .page:last-child { page-break-after: auto }
  .page svg { width: 100%; height: 100% }
</style>
${pages.map((svg) => `<div class="page">${svg}</div>`).join('\n')}`

const systemChromium = '/usr/bin/chromium-browser'
const browser = await chromium.launch(
  existsSync(systemChromium) ? { executablePath: systemChromium } : {},
)
const page = await browser.newPage()
await page.setContent(html)
await page.pdf({
  path: fileURLToPath(new URL('2bhk-sample.pdf', import.meta.url)),
  width: '297mm',
  height: '210mm',
  printBackground: true,
})
await browser.close()
console.log('Wrote samples/2bhk-sample.pdf')
