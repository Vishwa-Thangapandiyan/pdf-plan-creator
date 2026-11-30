import { test, expect } from '@playwright/test'

// The coordinate rule in a real browser: icons are stored as percent of the page, and Konva draws
// them on a canvas laid over the PDF. Wherever the page is drawn (any zoom, any window size, a
// page saved rotated), each icon must land on the same spot of the plan.
const created = []
test.afterEach(async ({ request }) => {
  while (created.length) await request.delete(`/api/plans/${created.pop()}`)
})

async function samplePlan(request, icons) {
  const plan = await (await request.post('/api/plans/sample')).json()
  created.push(plan.id)
  const saved = await request.put(`/api/plans/${plan.id}`, { data: { name: plan.name, icons } })
  expect(saved.status()).toBe(200)
  return plan.id
}

// A one-page PDF stored landscape (842 × 595) with /Rotate 90, so viewers show it portrait.
function rotatedPdf() {
  const content = '0 0 0 rg 20 20 200 100 re f'
  const objects = [
    '<< /Type /Catalog /Pages 2 0 R >>',
    '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
    '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 842 595] /Rotate 90 /Contents 4 0 R >>',
    `<< /Length ${content.length} >>\nstream\n${content}\nendstream`,
  ]
  let pdf = '%PDF-1.4\n'
  const offsets = objects.map((body, i) => {
    const at = pdf.length
    pdf += `${i + 1} 0 obj\n${body}\nendobj\n`
    return at
  })
  const xref = pdf.length
  pdf += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`
  pdf += offsets.map((at) => `${String(at).padStart(10, '0')} 00000 n \n`).join('')
  pdf += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`
  return Buffer.from(pdf, 'latin1')
}

async function openEditor(page, id) {
  await page.goto(`/plans/${id}/edit`)
  await expect(page.locator('main.canvas')).toHaveAttribute('aria-busy', 'false')
}

// The colour Konva drew at a spot given in percent of the page, nudged by (dx, dy) CSS pixels.
// The safety tile is 28px: 10px up-left of its centre is solid tile colour, clear of the symbol.
const colourAt = (page, x, y, dx = -10, dy = -10) =>
  page.locator('.icon-layer canvas').evaluate(
    (canvas, at) => {
      const box = canvas.getBoundingClientRect()
      const ratio = canvas.width / box.width
      const px = Math.round(((at.x / 100) * box.width + at.dx) * ratio)
      const py = Math.round(((at.y / 100) * box.height + at.dy) * ratio)
      return [...canvas.getContext('2d').getImageData(px, py, 1, 1).data.slice(0, 3)]
    },
    { x, y, dx, dy },
  )
const isRed = ([r, g, b]) => r > 150 && g < 80 && b < 80 // --safety-red #b3261e
const isGreen = ([r, g, b]) => g > 90 && r < 60 && b < 110 // --safety-green #1d7348

async function expectLayerOverPage(page) {
  const pdfBox = await page.getByRole('img', { name: /^Page \d of the plan$/ }).boundingBox()
  const layerBox = await page.locator('.icon-layer canvas').boundingBox()
  for (const side of ['x', 'y', 'width', 'height']) {
    expect(Math.abs(layerBox[side] - pdfBox[side])).toBeLessThanOrEqual(1)
  }
}

test('Icons stay on the same spot of the plan when zooming and resizing', async ({
  page,
  request,
}) => {
  const id = await samplePlan(request, [
    { page_number: 1, icon_type: 'fire_extinguisher', position_x: 30, position_y: 40 },
    { page_number: 1, icon_type: 'first_aid', position_x: 75, position_y: 65 },
  ])
  await page.setViewportSize({ width: 1440, height: 900 })
  await openEditor(page, id)

  const check = async () => {
    await expectLayerOverPage(page)
    await expect.poll(() => colourAt(page, 30, 40).then(isRed)).toBe(true)
    await expect.poll(() => colourAt(page, 75, 65).then(isGreen)).toBe(true)
    expect(isRed(await colourAt(page, 50, 50))).toBe(false) // nothing drawn where no icon is
  }
  await check()
  await expect(page.getByRole('list', { name: 'Icons on this page' })).toContainText(
    'Fire extinguisher, 30% across, 40% down',
  )

  await page.getByRole('button', { name: 'Zoom in' }).click()
  await page.getByRole('button', { name: 'Zoom in' }).click()
  await expect(page.getByLabel('Zoom level')).toHaveText('150%')
  await check()

  await page.getByRole('button', { name: 'Fit page to screen' }).click()
  await page.setViewportSize({ width: 1000, height: 760 })
  await check()
})

test('a page saved rotated is measured as it is displayed', async ({ page, request }) => {
  const upload = await request.post('/api/plans', {
    multipart: {
      name: 'Rotated test page',
      pdf: { name: 'rotated.pdf', mimeType: 'application/pdf', buffer: rotatedPdf() },
    },
  })
  expect(upload.status()).toBe(201)
  const { id } = await upload.json()
  created.push(id)
  await request.put(`/api/plans/${id}`, {
    data: {
      name: 'Rotated test page',
      icons: [{ page_number: 1, icon_type: 'fire_extinguisher', position_x: 50, position_y: 25 }],
    },
  })

  await openEditor(page, id)
  const box = await page.getByRole('img', { name: 'Page 1 of the plan' }).boundingBox()
  expect(box.height / box.width).toBeCloseTo(842 / 595, 1) // shown portrait, as viewers show it
  await expectLayerOverPage(page)
  // 50% across and 25% down the page as it appears, not as it is stored
  await expect.poll(() => colourAt(page, 50, 25).then(isRed)).toBe(true)
})
