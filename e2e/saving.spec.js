import { test, expect } from '@playwright/test'
import {
  colourAt,
  iconList,
  isGreen,
  isRed,
  openEditor,
  samplePlan,
  screenPoint,
} from './helpers.js'

// Saving: what the editor shows is what the database keeps.
const created = []
test.afterEach(async ({ request }) => {
  while (created.length) await request.delete(`/api/plans/${created.pop()}`)
})
async function newPlan(request, icons = []) {
  const id = await samplePlan(request, icons)
  created.push(id)
  return id
}
const stored = async (request, id) => (await (await request.get(`/api/plans/${id}`)).json()).icons

test('Icon positions can be saved to the database', async ({ page, request }) => {
  const id = await newPlan(request)
  await page.setViewportSize({ width: 1440, height: 900 })
  await openEditor(page, id)

  // place two icons, move one with the keyboard
  await page.getByRole('button', { name: 'Fire extinguisher' }).click()
  for (const [x, y] of [
    [25, 35],
    [70, 60],
  ]) {
    const at = await screenPoint(page, x, y)
    await page.mouse.click(at.x, at.y)
  }
  await page.keyboard.press('Escape')
  await iconList(page).getByRole('button').first().focus()
  await page.keyboard.press('Shift+ArrowRight')
  await expect(page.locator('.status')).toHaveText('Unsaved changes')

  // what the editor holds, in full precision
  const shown = await iconList(page)
    .getByRole('button')
    .evaluateAll((buttons) => buttons.map((b) => [Number(b.dataset.x), Number(b.dataset.y)]))

  await page.getByRole('button', { name: 'Save plan' }).click()
  await expect(page.locator('.status')).toHaveText(/Saved at \d\d:\d\d$/)
  await expect(page.getByRole('status').filter({ hasText: 'Plan saved' })).toContainText(
    '2 icons on 1 page', // both on page 1
  )

  const icons = await stored(request, id)
  expect(icons.map((i) => [i.page_number, i.icon_type])).toEqual([
    [1, 'fire_extinguisher'],
    [1, 'fire_extinguisher'],
  ])
  expect(icons.map((i) => [i.position_x, i.position_y])).toEqual(shown)

  // save again after a change: still two icons, not four
  await page.keyboard.press('Shift+ArrowDown')
  await page.keyboard.press('Control+s')
  await expect(page.locator('.status')).toHaveText(/Saved at/)
  expect(await stored(request, id)).toHaveLength(2)
})

test('rename in the top bar is saved with the plan', async ({ page, request }) => {
  const id = await newPlan(request)
  await page.setViewportSize({ width: 1440, height: 900 })
  await openEditor(page, id)
  await page.keyboard.press('F2')
  await page.getByLabel('Plan name').fill('Renamed in the editor')
  await page.keyboard.press('Enter')
  await page.getByRole('button', { name: 'Save plan' }).click()
  await expect(page.locator('.status')).toHaveText(/Saved at/)
  const plan = await (await request.get(`/api/plans/${id}`)).json()
  expect(plan.name).toBe('Renamed in the editor')
})

test('leaving with unsaved changes asks first, and can save on the way out', async ({
  page,
  request,
}) => {
  const id = await newPlan(request)
  await page.setViewportSize({ width: 1440, height: 900 })
  await openEditor(page, id)
  await page.keyboard.press('3') // kitchen stove
  await page.keyboard.press('Enter')

  await page.getByRole('link', { name: 'Plans', exact: true }).click()
  const ask = page.getByRole('alertdialog', { name: 'Leave without saving?' })
  await expect(ask).toBeVisible()
  await ask.getByRole('button', { name: 'Stay' }).click()
  await expect(page).toHaveURL(`/plans/${id}/edit`)

  await page.getByRole('link', { name: 'Plans', exact: true }).click()
  await ask.getByRole('button', { name: 'Save and leave' }).click()
  await expect(page).toHaveURL('/')
  expect(await stored(request, id)).toHaveLength(1)
})

test('Saved icons appear in the same positions, including after browser refresh', async ({
  page,
  request,
}) => {
  const id = await newPlan(request)
  await page.setViewportSize({ width: 1440, height: 900 })
  await openEditor(page, id)

  // place a fire extinguisher on page 1 and a first aid on page 2, then save
  await page.getByRole('button', { name: 'Fire extinguisher' }).click()
  let at = await screenPoint(page, 33, 44)
  await page.mouse.click(at.x, at.y)
  await page.getByRole('button', { name: 'Next page' }).click()
  await expect(page.locator('main.canvas')).toHaveAttribute('aria-busy', 'false')
  await page.getByRole('button', { name: 'First aid' }).click()
  at = await screenPoint(page, 66, 55)
  await page.mouse.click(at.x, at.y)
  await page.keyboard.press('Escape')
  await page.getByRole('button', { name: 'Save plan' }).click()
  await expect(page.locator('.status')).toHaveText(/Saved at/)

  const positions = () =>
    iconList(page)
      .getByRole('listitem')
      .evaluateAll((items) =>
        items.map((li) => {
          const b = li.querySelector('button')
          return b ? [b.dataset.x, b.dataset.y] : li.textContent.trim()
        }),
      )
  const onPage2 = await positions()
  await page.getByRole('button', { name: 'Previous page' }).click()
  const onPage1 = await positions()

  // refresh: everything comes back from the database, exactly
  await page.reload()
  await expect(page.locator('main.canvas')).toHaveAttribute('aria-busy', 'false', {
    timeout: 15_000,
  })
  expect(await positions()).toEqual(onPage1)
  await expect.poll(() => colourAt(page, 33, 44).then(isRed)).toBe(true)
  await page.getByRole('button', { name: 'Next page' }).click()
  await expect(page.locator('main.canvas')).toHaveAttribute('aria-busy', 'false')
  expect(await positions()).toEqual(onPage2)
  await expect.poll(() => colourAt(page, 66, 55).then(isGreen)).toBe(true)
  await expect(page.locator('.status')).toHaveCount(0) // nothing unsaved after a fresh open

  // and the viewer shows the same, at another window size
  await page.setViewportSize({ width: 1024, height: 768 })
  await openEditor(page, id, { view: true })
  await expect.poll(() => colourAt(page, 33, 44).then(isRed)).toBe(true)
})
