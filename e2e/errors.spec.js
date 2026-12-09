import { test, expect } from '@playwright/test'
import { readFileSync } from 'node:fs'
import { screenPoint, colourAt, isRed } from './helpers.js'

// Acceptance criterion 9: the whole app, end to end, with every error the browser or the server
// could raise being watched. A "critical" error is one of:
//   - a script error in the page (an uncaught exception, which can leave a screen half drawn)
//   - an error the app logs to the console
//   - a server answer of 500 or more (the backend crashed instead of saying what was wrong)
// A 4xx answer is not an error here: it is the API saying, in a sentence, what to fix.
const SAMPLE = readFileSync(new URL('../samples/2bhk-sample.pdf', import.meta.url))
const created = []
test.afterEach(async ({ request }) => {
  while (created.length) await request.delete(`/api/plans/${created.pop()}`)
})

// Collects every critical error on the page from now on.
function watchForErrors(page) {
  const errors = []
  page.on('pageerror', (err) => errors.push(`page error: ${err.message}`))
  page.on('console', (msg) => {
    // Chromium also logs each 4xx answer as "Failed to load resource"; those are expected
    // refusals, and server failures are caught by status below.
    if (msg.type() === 'error' && !msg.text().startsWith('Failed to load resource')) {
      errors.push(`console: ${msg.text()}`)
    }
  })
  page.on('response', (res) => {
    if (res.status() >= 500) errors.push(`server ${res.status()}: ${res.url()}`)
  })
  return errors
}

test('The application works without critical frontend or backend errors', async ({ page }) => {
  test.slow() // the whole flow, in one test
  const errors = watchForErrors(page)
  await page.setViewportSize({ width: 1440, height: 900 })

  // 1. The Plans screen, then upload a PDF
  await page.goto('/')
  await expect(page.locator('main.library')).toHaveAttribute('aria-busy', 'false')
  await page.locator('input[type="file"]').setInputFiles({
    name: 'ground-floor-2bhk.pdf',
    mimeType: 'application/pdf',
    buffer: SAMPLE,
  })
  const dialog = page.getByRole('dialog', { name: 'New plan' })
  await dialog.getByLabel('Plan name').fill('No errors test plan')
  await dialog.getByRole('button', { name: 'Create plan' }).click()

  // 2. The editor: place an icon on page 1, go to page 2 and back, save
  await expect(page).toHaveURL(/\/plans\/\d+\/edit$/)
  const id = page.url().match(/plans\/(\d+)/)[1]
  created.push(id)
  await expect(page.locator('main.canvas')).toHaveAttribute('aria-busy', 'false', {
    timeout: 15_000,
  })
  await page.getByRole('button', { name: 'Fire extinguisher' }).click()
  const at = await screenPoint(page, 40, 50)
  await page.mouse.click(at.x, at.y)
  await page.keyboard.press('Escape')
  await page.keyboard.press('PageDown')
  await expect(page.locator('.pg')).toContainText('2 of 2')
  await page.keyboard.press('PageUp')
  await expect(page.locator('.pg')).toContainText('1 of 2')
  await page.getByRole('button', { name: 'Save plan' }).click()
  await expect(page.locator('.status')).toHaveText(/Saved at/)

  // 3. The viewer, then a browser refresh: the icon is still there
  await page.goto(`/plans/${id}`)
  await expect(page.locator('main.canvas')).toHaveAttribute('aria-busy', 'false', {
    timeout: 15_000,
  })
  await page.reload()
  await expect(page.locator('main.canvas')).toHaveAttribute('aria-busy', 'false', {
    timeout: 15_000,
  })
  await expect.poll(() => colourAt(page, 40, 50).then(isRed)).toBe(true)

  // 4. A plan that doesn't exist: a sentence and a way back, not a blank screen
  await page.goto('/plans/999999999/edit')
  await expect(page.getByRole('alert')).toContainText('There’s no plan 999999999')
  await page.getByRole('link', { name: 'Back to plans' }).click()
  await expect(page.locator('main.library')).toHaveAttribute('aria-busy', 'false')

  expect(errors).toEqual([])
})

// The backend half: requests that are wrong get a 4xx and a sentence, never a crash.
test('wrong requests get a sentence saying what to fix, never a server error', async ({
  request,
}) => {
  const wrong = [
    () => request.get('/api/plans/abc'),
    () => request.get('/api/plans/999999999/pdf'),
    () => request.post('/api/plans', { multipart: { name: 'No file' } }),
    () =>
      request.post('/api/plans', {
        multipart: {
          name: 'Not a PDF',
          pdf: { name: 'a.pdf', mimeType: 'application/pdf', buffer: Buffer.from('hello') },
        },
      }),
    () => request.put('/api/plans/999999999', { data: { name: 'x', icons: [] } }),
    () => request.post('/api/plans/sample', { data: { sample: 'garage' } }),
  ]
  for (const send of wrong) {
    const res = await send()
    expect(res.status(), res.url()).toBeGreaterThanOrEqual(400)
    expect(res.status(), res.url()).toBeLessThan(500)
    const { error } = await res.json()
    expect(error, res.url()).toMatch(/^\S.*[.?]$/) // a whole sentence
  }

  // and a plan with a bad icon type is refused before anything is saved
  const plan = await (await request.post('/api/plans/sample', { data: { sample: 'drawn' } })).json()
  created.push(plan.id)
  const bad = await request.put(`/api/plans/${plan.id}`, {
    data: {
      name: plan.name,
      // a key no icon type can have (keys are lower-case letters, digits and _), so this holds
      // even when someone has made an icon type of their own called "Piano" (#29)
      icons: [{ icon_type: 'Piano!', page_number: 1, position_x: 5, position_y: 5 }],
    },
  })
  expect(bad.status()).toBe(400)
  expect((await bad.json()).error).toContain('Piano!')
})
