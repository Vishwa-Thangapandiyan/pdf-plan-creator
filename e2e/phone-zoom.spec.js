import { test, expect } from '@playwright/test'
import { colourAt, isRed, openEditor, samplePlan, screenPoint } from './helpers.js'

// A phone's full-screen view (#16): tap the plan to read it up close, pinch to zoom, Close to go back.
// A phone screen with touch, so taps and pinches are real touch events.
test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true })

const created = []
test.afterEach(async ({ request }) => {
  while (created.length) await request.delete(`/api/plans/${created.pop()}`)
})

// Two fingers on the screen, moved apart (or together) from `from` to `to` pixels.
async function pinch(page, from, to) {
  const cdp = await page.context().newCDPSession(page)
  const { width, height } = page.viewportSize()
  const [cx, cy] = [width / 2, height / 2]
  const fingers = (spread) => [
    { x: cx - spread / 2, y: cy, id: 0 },
    { x: cx + spread / 2, y: cy, id: 1 },
  ]
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: fingers(from) })
  for (let step = 1; step <= 8; step++) {
    const spread = from + ((to - from) * step) / 8
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: fingers(spread) })
  }
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
}

test('on a phone, tapping the plan opens it full screen at that spot; pinch zooms; Close goes back', async ({
  page,
  request,
}) => {
  const id = await samplePlan(request, [
    { page_number: 1, icon_type: 'fire_extinguisher', position_x: 30, position_y: 40 },
  ])
  created.push(id)
  await openEditor(page, id, { view: true })
  await expect(page.getByText('Tap the plan to zoom in.')).toBeVisible()
  const zoom = page.getByLabel('Zoom level')
  await expect(zoom).toBeHidden() // the whole page, no zoom controls

  // tap the fire extinguisher
  const spot = await screenPoint(page, 30, 40)
  await page.touchscreen.tap(spot.x, spot.y)
  const close = page.getByRole('button', { name: 'Close' })
  await expect(close).toBeFocused()
  await expect(zoom).toHaveText('300%')
  await expect(page.getByText('Tap the plan to zoom in.')).toBeHidden()

  // the tapped spot is now across the middle of the screen (as far as the page's edge allows),
  // and the icon is still drawn on it
  const centred = await screenPoint(page, 30, 40)
  expect(Math.abs(centred.x - 195)).toBeLessThan(4)
  expect(centred.y).toBeGreaterThan(0)
  expect(centred.y).toBeLessThan(844)
  expect(isRed(await colourAt(page, 30, 40))).toBe(true)

  // pinch: fingers twice as far apart double the zoom (kept within 400%), together halves it
  await pinch(page, 100, 200)
  await expect(zoom).toHaveText('400%')
  await pinch(page, 200, 100)
  await expect(zoom).toHaveText('200%')

  // Close: the whole page again, fitting the screen, and the screen scrolls again
  await close.click()
  await expect(close).toBeHidden()
  await expect(zoom).toBeHidden()
  await expect(page.getByText('Tap the plan to zoom in.')).toBeVisible()
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390)
  expect(await page.evaluate(() => document.documentElement.style.overflow)).toBe('')
  // the phone's smaller 18px tile again: 5px from its centre is still tile colour
  await expect.poll(async () => isRed(await colourAt(page, 30, 40, -5, -5))).toBe(true)
})

test('on a phone, Esc also closes the full-screen view', async ({ page, request }) => {
  const id = await samplePlan(request, [])
  created.push(id)
  await openEditor(page, id, { view: true })
  const spot = await screenPoint(page, 50, 50)
  await page.touchscreen.tap(spot.x, spot.y)
  await expect(page.getByRole('button', { name: 'Close' })).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(page.getByRole('button', { name: 'Close' })).toBeHidden()
})
