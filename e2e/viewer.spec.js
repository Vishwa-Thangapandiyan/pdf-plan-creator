import { test, expect } from '@playwright/test'
import { colourAt, iconList, isGreen, isRed, openEditor, samplePlan } from './helpers.js'

// The viewer: a saved plan, read-only, reached from the dashboard.
const created = []
test.afterEach(async ({ request }) => {
  while (created.length) await request.delete(`/api/plans/${created.pop()}`)
})

test('A saved plan can be viewed successfully', async ({ page, request }) => {
  const id = await samplePlan(request, [
    { page_number: 1, icon_type: 'fire_extinguisher', position_x: 30, position_y: 40 },
    { page_number: 2, icon_type: 'first_aid', position_x: 70, position_y: 60 },
  ])
  created.push(id)
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto('/')
  const row = page
    .locator('.register tbody tr')
    .filter({ has: page.locator(`a[href="/plans/${id}"]`) })
  await row.getByRole('link', { name: 'View' }).click()
  await expect(page).toHaveURL(`/plans/${id}`)
  await expect(page.locator('main.canvas')).toHaveAttribute('aria-busy', 'false', {
    timeout: 15_000,
  })

  // the PDF and its saved icons, with nothing to edit
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('2BHK Residence (sample)')
  await expect.poll(() => colourAt(page, 30, 40).then(isRed)).toBe(true)
  await expect(page.getByRole('complementary', { name: 'Icon types and pages' })).toBeHidden()
  await expect(page.getByRole('button', { name: 'Undo' })).toBeHidden()
  await expect(iconList(page).getByRole('button')).toHaveCount(0)
  await expect(page.locator('.readout')).toHaveText('1 icon on this page')

  // page 2 from the pages list beside the schedule
  const legend = page.getByRole('tabpanel', { name: 'Legend' })
  await legend.getByRole('button', { name: /Page 2/ }).click()
  await expect.poll(() => colourAt(page, 70, 60).then(isGreen)).toBe(true)

  // Edit plan opens the editor on the same plan, at the page being viewed
  await page.getByRole('link', { name: 'Edit plan' }).click()
  await expect(page).toHaveURL(`/plans/${id}/edit?page=2`)
  await expect(page.getByRole('button', { name: 'Fire extinguisher' })).toBeVisible()
  await page.goto(`/plans/${id}`)
  await page.getByRole('link', { name: 'Back to plans' }).click()
  await expect(page).toHaveURL('/')
})

test('the viewer on a phone: the plan, a Back to plans button, and the schedule', async ({
  page,
  request,
}) => {
  const id = await samplePlan(request, [])
  created.push(id)
  await page.setViewportSize({ width: 390, height: 844 })
  await openEditor(page, id, { view: true })
  await expect(page.getByRole('link', { name: 'Back to plans' })).toBeVisible()
  await expect(page.getByText('View only on a phone.')).toBeHidden() // a viewer needs no such note
  await expect(page.getByRole('heading', { name: 'Icon schedule' })).toBeVisible()
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390)
})
