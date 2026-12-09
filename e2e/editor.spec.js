import { test, expect } from '@playwright/test'

// The editor in a real browser, on a fresh copy of the 2-page sample plan (samples/2bhk-sample.pdf).
let planId
test.beforeEach(async ({ request }) => {
  const res = await request.post('/api/plans/sample', { data: { sample: 'drawn' } })
  expect(res.status()).toBe(201)
  planId = (await res.json()).id
})
test.afterEach(async ({ request }) => {
  await request.delete(`/api/plans/${planId}`)
})

// How many pixels of a canvas are dark: a drawn floor plan has thousands, blank paper none.
const darkPixels = (canvas) =>
  canvas.evaluate((c) => {
    const data = c.getContext('2d').getImageData(0, 0, c.width, c.height).data
    let dark = 0
    for (let i = 0; i < data.length; i += 4) if (data[i] < 128) dark++
    return dark
  })

async function openEditor(page) {
  await page.goto(`/plans/${planId}/edit`)
  // the first open compiles the editor in the dev server, so it gets longer than the default 5s
  await expect(page.locator('main.canvas')).toHaveAttribute('aria-busy', 'false', {
    timeout: 15_000,
  })
}

test('The PDF renders correctly in the browser', async ({ page }) => {
  const errors = []
  page.on('pageerror', (err) => errors.push(err.message))
  await openEditor(page)

  const first = page.getByRole('img', { name: 'Page 1 of the plan' })
  expect(await darkPixels(first)).toBeGreaterThan(2000)
  // the page keeps the PDF's shape: A4 landscape, 297 × 210
  const box = await first.boundingBox()
  expect(box.width / box.height).toBeCloseTo(297 / 210, 1)

  // a thumbnail of each page, drawn too
  const thumbs = page.locator('.page-row canvas')
  await expect(thumbs).toHaveCount(2)
  await expect.poll(() => darkPixels(thumbs.nth(1))).toBeGreaterThan(50)

  await page.getByRole('button', { name: 'Next page' }).click()
  await expect(page.locator('main.canvas')).toHaveAttribute('aria-busy', 'false')
  const second = page.getByRole('img', { name: 'Page 2 of the plan' })
  expect(await darkPixels(second)).toBeGreaterThan(2000)
  expect(errors).toEqual([])
})

test('zoom with the buttons and Ctrl+scroll, move with Space+drag, and fit again', async ({
  page,
}) => {
  await openEditor(page)
  const pageBox = page.locator('.canvas .page')
  const zoom = page.getByLabel('Zoom level')
  const fitted = (await pageBox.boundingBox()).width

  await page.getByRole('button', { name: 'Zoom in' }).click()
  await expect(zoom).toHaveText('125%')
  expect((await pageBox.boundingBox()).width).toBeCloseTo(fitted * 1.25, -1)

  const well = page.locator('main.canvas .scroller') // the part that scrolls
  const view = await well.boundingBox()
  const middle = { x: view.x + view.width / 2, y: view.y + view.height / 2 }
  await page.mouse.move(middle.x, middle.y)
  await page.keyboard.down('Control')
  await page.mouse.wheel(0, -300)
  await page.keyboard.up('Control')
  await expect.poll(async () => parseInt(await zoom.textContent())).toBeGreaterThan(125)

  // zoomed in, Space+drag moves the view the way the hand pulls the paper
  const scroll = () => well.evaluate((el) => ({ left: el.scrollLeft, top: el.scrollTop }))
  const before = await scroll()
  await page.keyboard.down('Space')
  await page.mouse.down()
  await page.mouse.move(middle.x - 150, middle.y - 100, { steps: 5 })
  await page.mouse.up()
  await page.keyboard.up('Space')
  const after = await scroll()
  expect(after.left - before.left).toBeCloseTo(150, -1)
  expect(after.top - before.top).toBeCloseTo(100, -1)

  // however far it's zoomed and moved, the page and zoom bar and the readout stay in view
  const frame = await page.locator('main.canvas').boundingBox()
  for (const overlay of ['.navzoom', '.readout']) {
    const at = await page.locator(overlay).boundingBox()
    expect(at.x).toBeGreaterThanOrEqual(frame.x)
    expect(at.x + at.width).toBeLessThanOrEqual(frame.x + frame.width)
    expect(at.y + at.height).toBeLessThanOrEqual(frame.y + frame.height)
  }

  await page.getByRole('button', { name: 'Fit page to screen' }).click()
  await expect(zoom).toHaveText('100%')
  expect((await pageBox.boundingBox()).width).toBeCloseTo(fitted, 0)
})

test('zoomed in and scrolled, the rulers stay at the edges of the plan area', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await openEditor(page)
  for (let i = 0; i < 3; i++) await page.getByRole('button', { name: 'Zoom in' }).click()
  await expect(page.getByLabel('Zoom level')).toHaveText('200%')
  const well = page.locator('main.canvas .scroller')
  const across = page.locator('.ruler-x')
  const down = page.locator('.ruler-y')

  // at the page's top-left corner, the rulers sit outside the page, as at 100%
  await well.evaluate((el) => el.scrollTo(0, 0))
  const pageAt = await page.locator('.canvas .page').boundingBox()
  await expect.poll(async () => (await across.boundingBox()).y).toBeLessThan(pageAt.y)
  await expect(across).not.toHaveClass(/pinned/)

  // scrolled into the middle of the page, they slide back to the top and left of the view
  await well.evaluate((el) => el.scrollTo(600, 400))
  const view = await well.boundingBox()
  await expect.poll(async () => Math.round((await across.boundingBox()).y)).toBe(Math.round(view.y))
  await expect.poll(async () => Math.round((await down.boundingBox()).x)).toBe(Math.round(view.x))
  await expect(across).toHaveClass(/pinned/)
  await expect(down).toHaveClass(/pinned/)
})

test('the page is in the address: a refresh or a shared link opens the same page', async ({
  page,
}) => {
  await openEditor(page)
  const shown = page.locator('.navzoom .pg')
  await page.getByRole('button', { name: 'Next page' }).click()
  await expect(page).toHaveURL(`/plans/${planId}/edit?page=2`)
  await expect(shown).toContainText('2 of 2')

  await page.reload()
  await expect(page.locator('main.canvas')).toHaveAttribute('aria-busy', 'false')
  await expect(shown).toContainText('2 of 2')

  // the viewer, from a shared link, and its Edit plan keeps the page
  await page.goto(`/plans/${planId}?page=2`)
  await expect(shown).toContainText('2 of 2')
  await page.getByRole('link', { name: 'Edit plan' }).click()
  await expect(page).toHaveURL(`/plans/${planId}/edit?page=2`)

  // back to page 1: the address needs no ?page, and Back leaves the editor, not page by page
  await page.getByRole('button', { name: 'Previous page' }).click()
  await expect(page).toHaveURL(`/plans/${planId}/edit`)
  await page.goBack()
  await expect(page).toHaveURL(`/plans/${planId}?page=2`)
})
