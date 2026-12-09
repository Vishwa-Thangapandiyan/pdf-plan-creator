import { expect } from '@playwright/test'

// Shared by the browser tests: plans made for a test, and reading what's drawn on the plan.

/** A new plan from the sample PDF with these icons saved on it; returns its id. */
export async function samplePlan(request, icons) {
  const plan = await (await request.post('/api/plans/sample', { data: { sample: 'drawn' } })).json()
  const saved = await request.put(`/api/plans/${plan.id}`, { data: { name: plan.name, icons } })
  expect(saved.status()).toBe(200)
  return plan.id
}

/** Opens a plan in the editor (or, with `view`, the viewer) and waits for its page to be drawn. */
export async function openEditor(page, id, { view = false } = {}) {
  await page.goto(view ? `/plans/${id}` : `/plans/${id}/edit`)
  // the first open compiles the editor in the dev server, so it gets longer than the default 5s
  await expect(page.locator('main.canvas')).toHaveAttribute('aria-busy', 'false', {
    timeout: 15_000,
  })
}

// The colour Konva drew at a spot given in percent of the page, nudged by (dx, dy) CSS pixels.
// The safety tile is 28px: 10px up-left of its centre is solid tile colour, clear of the symbol.
export const colourAt = (page, x, y, dx = -10, dy = -10) =>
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
export const isRed = ([r, g, b]) => r > 150 && g < 80 && b < 80 // --safety-red #b3261e
export const isGreen = ([r, g, b]) => g > 90 && r < 60 && b < 110 // --safety-green #1d7348

export async function expectLayerOverPage(page) {
  const pdfBox = await page.getByRole('img', { name: /^Page \d of the plan$/ }).boundingBox()
  const layerBox = await page.locator('.icon-layer canvas').boundingBox()
  for (const side of ['x', 'y', 'width', 'height']) {
    expect(Math.abs(layerBox[side] - pdfBox[side])).toBeLessThanOrEqual(1)
  }
}

// The point on screen at (x, y) percent of the drawn page.
export async function screenPoint(page, x, y) {
  const box = await page.locator('.icon-layer').boundingBox()
  return { x: box.x + (x / 100) * box.width, y: box.y + (y / 100) * box.height }
}
export const iconList = (page) => page.getByRole('list', { name: 'Icons on this page' })
